import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Permission, PermissionCheck } from '@/lib/types';

/**
 * Hook personalizado para verificar permisos del usuario
 *
 * Uso:
 * const permissions = usePermissions();
 * if (permissions.canRegisterExpenses) { ... }
 * if (permissions.canManageEntities) { ... }
 * if (permissions.hasPermission('expenses.register')) { ... }
 */
export function usePermissions(): PermissionCheck {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isEmployee, setIsEmployee] = useState(false);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    const fetchPermissions = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      // Obtener perfil con rol y permisos
      const { data: profile } = await supabase
        .from('profiles')
        .select(`
          id,
          role_id,
          roles (
            id,
            name,
            role_permissions (
              permission_id,
              permissions (
                id,
                name,
                description,
                resource,
                action,
                scope
              )
            )
          )
        `)
        .eq('id', user.id)
        .single();

      if (profile && profile.roles) {
        const role = profile.roles as any;
        const rolePermissions = role.role_permissions || [];

        // Extraer permisos
        const userPermissions: Permission[] = rolePermissions
          .map((rp: any) => rp.permissions)
          .filter(Boolean);

        setPermissions(userPermissions);
        setIsAdmin(role.name === 'admin');
        setIsEmployee(role.name === 'employee');
      }

      setLoading(false);
    };

    fetchPermissions();
  }, [supabase]);

  // Verificar si tiene un permiso específico por nombre
  const hasPermission = (permissionName: string): boolean => {
    return permissions.some(p => p.name === permissionName);
  };

  // Permisos específicos simplificados
  const canManageEntities = hasPermission('entities.manage');
  const canManageCategories = hasPermission('categories.manage');
  const canViewDashboard = hasPermission('dashboard.view');
  const canRegisterExpenses = hasPermission('expenses.register');
  const canRegisterIncomes = hasPermission('incomes.register');
  const canViewTotals = hasPermission('totals.view');

  return {
    hasPermission,
    canManageEntities,
    canManageCategories,
    canViewDashboard,
    canRegisterExpenses,
    canRegisterIncomes,
    canViewTotals,
    isAdmin,
    isEmployee,
    permissions,
    loading,
  };
}
