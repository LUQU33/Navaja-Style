import { apiFetch } from "./client";

// Devuelve { token, usuario }
export function loginApi({ email, password }) {
  return apiFetch("/auth/login", { method: "POST", body: { email, password } });
}

// Devuelve el usuario creado (el backend no devuelve token al registrar)
export function registerApi({ nombre, apellido, email, password }) {
  return apiFetch("/auth/register", {
    method: "POST",
    body: { nombre, apellido, email, password },
  });
}
