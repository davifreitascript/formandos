
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function FormandoRoute() {
  const {
    session,
    loading,
    isFormando,
    formandoLoading,
  } = useAuth()

  if (loading || formandoLoading) {
    return (
      <div className="min-h-screen bg-[#111111] flex items-center justify-center">
        <p className="text-[#c5a46d]">
          Verificando acesso...
        </p>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/formando/login" replace />
  }

  if (!isFormando) {
    return (
      <div className="min-h-screen bg-[#111111] flex items-center justify-center p-6">
        <div className="text-center">
          <h1 className="text-xl text-[#c5a46d] mb-3">
            Acesso não autorizado
          </h1>
          <p className="text-gray-400">
            Esta conta não está vinculada a um cadastro de formando.
          </p>
        </div>
      </div>
    )
  }

  return <Outlet />
}