const crypto = require("node:crypto");
const pool = require("../config/db.config");
const ApiError = require("../utils/ApiError");

// Arma la orden completa (cabecera, envío, ítems y pago). No verifica de quién es.
async function armarOrden(ordenId) {
  const [ordenes] = await pool.execute(
    `SELECT id, estado, total, created_at,
            envio_calle, envio_numero, envio_piso_depto, envio_ciudad,
            envio_provincia, envio_codigo_postal, envio_referencia
     FROM ordenes WHERE id = ?`,
    [ordenId]
  );
  if (ordenes.length === 0) return null;
  const o = ordenes[0];

  const [items] = await pool.execute(
    `SELECT id, variante_id, descripcion, precio_unitario, cantidad, subtotal
     FROM orden_items WHERE orden_id = ? ORDER BY id`,
    [ordenId]
  );

  const [pagos] = await pool.execute(
    `SELECT pg.id, pg.metodo_id, m.nombre_visible AS metodo, pg.monto,
            pg.estado, pg.transaccion_id
     FROM pagos pg
     JOIN metodos_pago m ON m.id = pg.metodo_id
     WHERE pg.orden_id = ? ORDER BY pg.id LIMIT 1`,
    [ordenId]
  );

  return {
    id: o.id,
    estado: o.estado,
    total: o.total,
    created_at: o.created_at,
    envio: {
      calle: o.envio_calle,
      numero: o.envio_numero,
      piso_depto: o.envio_piso_depto,
      ciudad: o.envio_ciudad,
      provincia: o.envio_provincia,
      codigo_postal: o.envio_codigo_postal,
      referencia: o.envio_referencia,
    },
    items,
    pago: pagos[0] ?? null,
  };
}

async function listarPorUsuario(usuarioId) {
  const [filas] = await pool.execute(
    `SELECT o.id, o.estado, o.total, o.created_at,
            COALESCE(SUM(oi.cantidad), 0) AS cantidad_items
     FROM ordenes o
     LEFT JOIN orden_items oi ON oi.orden_id = o.id
     WHERE o.usuario_id = ?
     GROUP BY o.id
     ORDER BY o.created_at DESC, o.id DESC`,
    [usuarioId]
  );

  return filas.map((fila) => ({ ...fila, cantidad_items: Number(fila.cantidad_items) }));
}

// Devuelve null si la orden no existe o no es del usuario (salvo que sea admin).
// Así el controller responde 404 en ambos casos y no revela qué órdenes existen.
async function obtenerPorId(ordenId, usuario) {
  const [filas] = await pool.execute("SELECT usuario_id FROM ordenes WHERE id = ?", [ordenId]);

  if (filas.length === 0) return null;
  if (usuario.rol !== "admin" && filas[0].usuario_id !== usuario.id) return null;

  return armarOrden(ordenId);
}

// Checkout y pago simulado en una sola transacción: la orden nace "pagada".
// Si algo falla se hace rollback y no queda orden, pago ni cambio de stock o carrito.
async function crear(usuarioId, { direccion_id, metodo_id }) {
  const connection = await pool.getConnection();
  let ordenId;

  try {
    await connection.beginTransaction();

    // Candado propio del usuario: sus compras se atienden de a una (doble clic)
    await connection.execute("SELECT id FROM usuarios WHERE id = ? FOR UPDATE", [usuarioId]);

    // 1. Carrito
    const [carritos] = await connection.execute(
      "SELECT id FROM carritos WHERE usuario_id = ? ORDER BY id LIMIT 1",
      [usuarioId]
    );
    const carritoId = carritos[0]?.id;
    const [lineas] = carritoId
      ? await connection.execute(
          "SELECT variante_id, cantidad FROM carrito_items WHERE carrito_id = ? ORDER BY variante_id",
          [carritoId]
        )
      : [[]];

    if (lineas.length === 0) {
      throw new ApiError(400, "El carrito está vacío");
    }

    // 2. Dirección (del usuario) y método de pago (activo)
    const [direcciones] = await connection.execute(
      "SELECT * FROM direcciones WHERE id = ? AND usuario_id = ?",
      [direccion_id, usuarioId]
    );
    if (direcciones.length === 0) {
      throw new ApiError(404, "Dirección no encontrada");
    }
    const direccion = direcciones[0];

    const [metodos] = await connection.execute(
      "SELECT id, activo FROM metodos_pago WHERE id = ?",
      [metodo_id]
    );
    if (metodos.length === 0 || !metodos[0].activo) {
      throw new ApiError(400, "Método de pago no disponible");
    }

    // 3. Bloquear y validar cada variante, siempre en orden de id (evita interbloqueos).
    //    FOR UPDATE OF v bloquea solo la variante, no el producto, el color ni el talle.
    let totalCentavos = 0;
    const compra = [];

    for (const linea of lineas) {
      const [variantes] = await connection.execute(
        `SELECT v.stock, p.nombre AS producto, p.precio, p.estado,
                co.nombre AS color, t.nombre AS talle
         FROM variantes v
         JOIN productos p ON p.id = v.producto_id
         JOIN colores co ON co.id = v.color_id
         JOIN talles t ON t.id = v.talle_id
         WHERE v.id = ? FOR UPDATE OF v`,
        [linea.variante_id]
      );

      if (variantes.length === 0) {
        throw new ApiError(400, "Un producto del carrito ya no está disponible");
      }

      const v = variantes[0];
      const descripcion = `${v.producto} - ${v.color} - ${v.talle}`.slice(0, 255);

      if (v.estado !== "activo") {
        throw new ApiError(400, `Producto no disponible: ${descripcion}`);
      }
      if (linea.cantidad > v.stock) {
        throw new ApiError(400, `Stock insuficiente: ${descripcion} (quedan ${v.stock})`);
      }

      // Los precios se calculan en centavos enteros para evitar errores de redondeo
      const precioCentavos = Math.round(v.precio * 100);
      const subtotalCentavos = precioCentavos * linea.cantidad;
      totalCentavos += subtotalCentavos;

      compra.push({
        variante_id: linea.variante_id,
        cantidad: linea.cantidad,
        descripcion,
        precioCentavos,
        subtotalCentavos,
      });
    }

    const aDecimal = (centavos) => (centavos / 100).toFixed(2);

    // 4. Orden (nace pagada) con la dirección copiada
    const [resultadoOrden] = await connection.execute(
      `INSERT INTO ordenes
        (usuario_id, direccion_id, envio_calle, envio_numero, envio_piso_depto,
         envio_ciudad, envio_provincia, envio_codigo_postal, envio_referencia,
         total, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pagada')`,
      [
        usuarioId,
        direccion.id,
        direccion.calle,
        direccion.numero,
        direccion.piso_depto,
        direccion.ciudad,
        direccion.provincia,
        direccion.codigo_postal,
        direccion.referencia,
        aDecimal(totalCentavos),
      ]
    );
    ordenId = resultadoOrden.insertId;

    // 5. Líneas con descripción y precio congelados, y descuento de stock
    for (const item of compra) {
      await connection.execute(
        `INSERT INTO orden_items
          (orden_id, variante_id, descripcion, precio_unitario, cantidad, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          ordenId,
          item.variante_id,
          item.descripcion,
          aDecimal(item.precioCentavos),
          item.cantidad,
          aDecimal(item.subtotalCentavos),
        ]
      );
      await connection.execute(
        "UPDATE variantes SET stock = stock - ?, updated_at = NOW() WHERE id = ?",
        [item.cantidad, item.variante_id]
      );
    }

    // 6. Pago simulado: siempre aprobado
    const transaccionId = `SIM-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
    await connection.execute(
      `INSERT INTO pagos (orden_id, metodo_id, monto, estado, transaccion_id)
       VALUES (?, ?, ?, 'aprobado', ?)`,
      [ordenId, metodo_id, aDecimal(totalCentavos), transaccionId]
    );

    // 7. Vaciar el carrito (el carrito en sí se conserva)
    await connection.execute("DELETE FROM carrito_items WHERE carrito_id = ?", [carritoId]);

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return armarOrden(ordenId);
}

module.exports = { listarPorUsuario, obtenerPorId, crear };
