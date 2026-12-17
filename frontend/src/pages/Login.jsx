import { Navigate, useLocation } from "react-router-dom";
import AuthForm from "../components/AuthForm";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { usuario, login, register } = useAuth();
  const location = useLocation();

  // Si venía de una ruta protegida, vuelve a ella; si no, al inicio
  const destino = location.state?.from?.pathname ?? "/";

  if (usuario) return <Navigate to={destino} replace />;

  return (
    <AuthForm
      onLogin={({ email, password }) => login(email, password)}
      onRegister={register}
    />
  );
}
