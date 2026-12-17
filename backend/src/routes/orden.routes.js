const { Router } = require("express");
const { body, param } = require("express-validator");
const ordenController = require("../controllers/orden.controller");
const { verificarAutenticacion } = require("../middlewares/auth.middleware");
const { verificarValidaciones } = require("../middlewares/validaciones.middleware");

const router = Router();

// Máximo de un INT de MySQL: un entero mayor se rechaza con 400 en vez de dar error 500
const ENTERO = { min: 1, max: 2147483647 };

router.post(
  "/ordenes",
  verificarAutenticacion,
  body("direccion_id", "La dirección debe ser un entero positivo").isInt(ENTERO).toInt(),
  body("metodo_id", "El método de pago debe ser un entero positivo").isInt(ENTERO).toInt(),
  verificarValidaciones,
  ordenController.crear
);
router.get("/ordenes", verificarAutenticacion, ordenController.listar);
router.get(
  "/ordenes/:id",
  verificarAutenticacion,
  param("id", "El id debe ser un entero positivo").isInt(ENTERO),
  verificarValidaciones,
  ordenController.obtener
);

module.exports = router;
