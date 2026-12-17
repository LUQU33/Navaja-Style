const { Router } = require("express");
const categoriaRoutes = require("./categoria.routes");
const productoRoutes = require("./producto.routes");
const talleRoutes = require("./talle.routes");
const colorRoutes = require("./color.routes");
const varianteRoutes = require("./variante.routes");
const metodosPagoRoutes = require("./metodoPago.routes");
const usuarioRoutes = require("./usuario.routes");
const direccionRoutes = require("./direccion.routes");
const carritoRoutes = require("./carrito.routes");
const ordenRoutes = require("./orden.routes");
const authRoutes = require("./auth.routes");
const router = Router();

router.use(categoriaRoutes);
router.use(productoRoutes);
router.use(talleRoutes);
router.use(colorRoutes);
router.use(varianteRoutes);
router.use(metodosPagoRoutes);
router.use(usuarioRoutes);
router.use(direccionRoutes);
router.use(carritoRoutes);
router.use(ordenRoutes);

router.use(authRoutes);
module.exports = router;
