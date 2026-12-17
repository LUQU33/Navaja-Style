const ordenModel = require("../models/orden.model");

async function crear(req, res, next) {
  try {
    const orden = await ordenModel.crear(req.usuario.id, req.body);
    return res.status(201).json({
      success: true,
      message: "Orden creada y pagada correctamente",
      data: orden,
    });
  } catch (error) {
    next(error);
  }
}

async function listar(req, res, next) {
  try {
    const ordenes = await ordenModel.listarPorUsuario(req.usuario.id);
    return res.json({ success: true, data: ordenes });
  } catch (error) {
    next(error);
  }
}

async function obtener(req, res, next) {
  try {
    const orden = await ordenModel.obtenerPorId(req.params.id, req.usuario);
    if (!orden) {
      return res.status(404).json({ success: false, message: "Orden no encontrada" });
    }
    return res.json({ success: true, data: orden });
  } catch (error) {
    next(error);
  }
}

module.exports = { crear, listar, obtener };
