import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Login from './pages/Login';
import Catalogo from './pages/Catalogo';
import ProductDetail from './pages/ProductDetail';
import AdminPage from './pages/AdminPage';
import RutaProtegida from './components/RutaProtegida';
import './App.css';

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/catalogo" element={<Catalogo />} />
        <Route path="/producto/:id" element={<ProductDetail />} />
        <Route
          path="/admin"
          element={
            <RutaProtegida rol="admin">
              <AdminPage />
            </RutaProtegida>
          }
        />
      </Route>
    </Routes>
  );
}

export default App;