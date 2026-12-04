
import { Routes, Route } from 'react-router-dom'

import Layout from './components/Layout'

import Home from './pages/Home'
import Turma from './pages/Turma'
import Eventos from './pages/Eventos'
import Formandos from './pages/Formandos'
import Galeria from './pages/Galeria'
import Presentes from './pages/Presentes'
import MeuConvite from './pages/MeuConvite'

import CadastroFormando from './pages/CadastroFormando'

import AdminLogin from './pages/AdminLogin'
import ProtectedRoute from './components/ProtectedRoute'
import AdminDashboard from './pages/AdminDashboard'
import AdminFormandos from './pages/AdminFormandos'

function App() {
  return (
    <Routes>

      {/* Páginas públicas */}
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/turma" element={<Turma />} />
        <Route path="/eventos" element={<Eventos />} />
        <Route path="/formandos" element={<Formandos />} />
        <Route path="/galeria" element={<Galeria />} />
        <Route path="/presentes" element={<Presentes />} />
        <Route path="/meu-convite" element={<MeuConvite />} />
        <Route path="/cadastro-formando/:token" element={<CadastroFormando />} />
      </Route>

      {/* Login administrativo */}
      <Route
        path="/admin/login"
        element={<AdminLogin />}
      />

      {/* Área administrativa protegida */}
      <Route element={<ProtectedRoute />}>
        <Route
          path="/admin"
          element={<AdminDashboard />}
        />
      </Route>
      <Route
        path="/admin/formandos"
        element={<AdminFormandos />} />

    </Routes>
  )
}

export default App
