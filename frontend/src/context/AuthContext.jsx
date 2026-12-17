import { createContext, useContext, useState } from "react";
import { ApiError, apiFetch } from "../api/client";
import { loginApi, registerApi } from "../api/auth";

const AuthContext = createContext(null);

const CLAVE_TOKEN = "navaja.token";
const CLAVE_USUARIO = "navaja.usuario";
const SIN_SESION = { token: null, usuario: null };

// localStorage es la copia que sobrevive a la recarga; el estado es lo que React dibuja.
// Cualquier problema al leer (datos corruptos, almacenamiento bloqueado) = sin sesión.
function leerSesion() {
  try {
    const token = localStorage.getItem(CLAVE_TOKEN);
    const usuario = JSON.parse(localStorage.getItem(CLAVE_USUARIO));
    return token && usuario ? { token, usuario } : SIN_SESION;
  } catch {
    return SIN_SESION;
  }
}

function guardarSesion({ token, usuario }) {
  try {
    localStorage.setItem(CLAVE_TOKEN, token);
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
  } catch {
    // Si no se puede persistir, la sesión igual funciona hasta la próxima recarga
  }
}

function borrarSesion() {
  try {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
  } catch {
    // Nada que borrar si el almacenamiento no está disponible
  }
}

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(leerSesion);
  const { token, usuario } = sesion;

  const login = async (email, password) => {
    const nueva = await loginApi({ email, password });
    guardarSesion(nueva);
    setSesion({ token: nueva.token, usuario: nueva.usuario });
  };

  // Registrarse no inicia sesión: la persona entra después con sus datos
  const register = (datos) => registerApi(datos);

  const logout = () => {
    borrarSesion();
    setSesion(SIN_SESION);
  };

  // Como apiFetch pero agrega el token. Un 401 significa token vencido o usuario
  // inactivo: se cierra la sesión. (El login no pasa por acá: usa loginApi.)
  const fetchAuth = async (path, opciones = {}) => {
    if (!token) throw new ApiError("Necesitás iniciar sesión", { status: 401 });
    try {
      return await apiFetch(path, { ...opciones, token });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) logout();
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{ usuario, token, login, register, logout, fetchAuth }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Provider y hook conviven en este archivo (igual que AuthContext en TP3)
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de un AuthProvider");
  return ctx;
}
