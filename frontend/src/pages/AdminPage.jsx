import { useAuth } from "../context/AuthContext";
import "../components/RutaProtegida.css";

// Página provisoria: el panel con los CRUD se arma en las próximas etapas
export default function AdminPage() {
  const { usuario } = useAuth();

  return (
    <div className="navaja-aviso">
      <h1>Panel de administración</h1>
      <p>Hola, {usuario.nombre}. Acá van a ir las pantallas de gestión.</p>
    </div>
  );
}
