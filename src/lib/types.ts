// ============================================
// RBAC Types (Role-Based Access Control)
// ============================================

export type PermissionScope = 'all' | 'entity' | 'own';
export type PermissionAction = 'manage' | 'view' | 'register';
export type PermissionResource = 'expenses' | 'incomes' | 'categories' | 'entities' | 'dashboard' | 'totals';

export interface Permission {
  id: string;
  name: string;              // 'expenses.create.all'
  description?: string;
  resource: PermissionResource;
  action: PermissionAction;
  scope: PermissionScope;
  created_at?: string;
}

export interface Role {
  id: string;
  name: string;              // 'admin', 'employee', 'supervisor', etc.
  description?: string;
  active: boolean;
  created_at?: string;
}

export interface RolePermission {
  id: string;
  role_id: string;
  permission_id: string;
  created_at?: string;
}

// ============================================
// Original Types (Updated for RBAC)
// ============================================

export interface ExpenseCategory {
  id: string;
  name: string;
  description?: string;
  color?: string;
  tipo: 'gasto' | 'ingreso' | 'ambos';
  user_id?: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  category_id?: string;
  date: string;
  entity: string;
  user_id: string;
  receipt_url?: string;
  created_at?: string;
}

export interface Income {
    id: string;
    description: string;
    amount: number;
    category_id?: string;
    entity_id: string;
    user_id: string;
    receipt_url?: string;
    created_at?: string;
}

export interface Entity {
  id: string;
  name: string;
  totalExpenses: number;
  employeeCount: number;
  user_id?: string;  // Deprecated: usar entity_users en su lugar
  parent_id?: string | null;
  children?: Entity[];
}

export interface EntityUser {
  id: string;
  entity_id: string;
  user_id: string;
  can_register_expenses: boolean;
  can_register_incomes: boolean;
  can_view_totals: boolean;
  invited_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface UserEntityDashboard {
  user_id: string;
  entity_id: string;
  entity_name: string;
  can_register_expenses: boolean;
  can_register_incomes: boolean;
  can_view_totals: boolean;
  total_expenses?: number | null;
  total_incomes?: number | null;
  entity_created_at?: string;
}

export type AuditLogAction = 'inicio de sesion' | 'cierre de sesión' | 'añadir gasto' | 'editar gasto';

export interface AuditLog {
  id: string;
  user: string;
  userAvatar: string;
  action: AuditLogAction;
  details: string;
  date: string;
}

// Mantener UserRole para compatibilidad, pero ahora se usa role_id
export type UserRole = 'admin' | 'employee';

export interface Profile {
    id: string;
    role_id: string;           // FK a tabla roles
    email?: string;
    active?: boolean;
    role?: UserRole;           // Deprecated: mantener temporalmente para compatibilidad
    // entity_id REMOVIDO: usar entity_users en su lugar
}

export interface User {
    id: string;
    email: string | undefined;
    role_id: string;           // FK a tabla roles
    role_name?: string;        // Nombre del rol para display
    active?: boolean;
    role?: UserRole;           // Deprecated: mantener temporalmente para compatibilidad
    // entity_id y entity_name REMOVIDOS: usar entity_users en su lugar
}

// ============================================
// Helper Types
// ============================================

// Para verificar permisos en el frontend
export interface UserPermissions {
  user_id: string;
  role_id: string;
  role_name: string;
  permissions: Permission[];
  // entity_id REMOVIDO: usar entity_users para permisos por entidad
}

// Para el hook de permisos (simplificado)
export type PermissionCheck = {
  hasPermission: (permissionName: string) => boolean;
  // Permisos específicos simplificados
  canManageEntities: boolean;
  canManageCategories: boolean;
  canViewDashboard: boolean;
  canRegisterExpenses: boolean;
  canRegisterIncomes: boolean;
  canViewTotals: boolean;
  // Helpers de rol
  isAdmin: boolean;
  isEmployee: boolean;
  permissions: Permission[];
  loading: boolean;
};

// Para permisos específicos por entidad
export interface EntityPermissionCheck {
  entityId: string;
  canRegisterExpenses: boolean;
  canRegisterIncomes: boolean;
  canViewTotals: boolean;
}
