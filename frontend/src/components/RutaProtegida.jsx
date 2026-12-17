import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./RutaProtegida.css";

// Envuelve una página que exige sesión y, opcionalmente, un rol.
// Esto solo decide qué se muestra: la protección real la hace el backend (401/403).
export default function RutaProtegida({ rol, children }) {
  const { usuario } = useAuth();
  const location = useLocation();

  if (!usuario) {
    // Se guarda la ruta de origen para volver a ella después de iniciar sesión
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (rol && usuario.rol !== rol) {
    return (
      <div className="navaja-aviso">
        <h1>Sin permiso</h1>
        <p>No tenés permiso para ver esta página.</p>
        <Link to="/">Volver al inicio</Link>
      </div>
    );
  }

  return children;
}
