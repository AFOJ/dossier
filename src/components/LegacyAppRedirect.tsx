import { Navigate, useLocation } from "react-router-dom"

export function LegacyAppRedirect() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={`/app${pathname}${search}${hash}`} replace />
}
