'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePermissions } from '@/hooks/use-permissions';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermission?: string; // Permiso específico requerido
  requireAny?: string[]; // Requiere AL MENOS UNO de estos permisos
  requireAll?: string[]; // Requiere TODOS estos permisos
  fallbackUrl?: string; // URL a redirigir si no tiene permiso
}

export default function ProtectedRoute({
  children,
  requiredPermission,
  requireAny,
  requireAll,
  fallbackUrl = '/',
}: ProtectedRouteProps) {
  const router = useRouter();
  const permissions = usePermissions();
  const [isChecking, setIsChecking] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    // Esperar a que se carguen los permisos
    if (permissions.permissions.length === 0 && !permissions.isAdmin && !permissions.isEmployee) {
      return; // Aún cargando
    }

    let authorized = false;

    // Verificar permiso específico
    if (requiredPermission) {
      authorized = permissions.hasPermission(requiredPermission);
    }
    // Verificar si tiene AL MENOS UNO de los permisos
    else if (requireAny && requireAny.length > 0) {
      authorized = requireAny.some(perm => permissions.hasPermission(perm));
    }
    // Verificar si tiene TODOS los permisos
    else if (requireAll && requireAll.length > 0) {
      authorized = requireAll.every(perm => permissions.hasPermission(perm));
    }
    // Si no se especificó ningún permiso, permitir acceso
    else {
      authorized = true;
    }

    setHasAccess(authorized);
    setIsChecking(false);

    // Redirigir si no tiene acceso
    if (!authorized) {
      router.push(fallbackUrl);
    }
  }, [permissions, requiredPermission, requireAny, requireAll, router, fallbackUrl]);

  // Mostrar loading mientras verifica permisos
  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Verificando permisos...</p>
        </div>
      </div>
    );
  }

  // No renderizar nada si no tiene acceso (mientras redirige)
  if (!hasAccess) {
    return null;
  }

  // Renderizar el contenido si tiene acceso
  return <>{children}</>;
}
