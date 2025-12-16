'use server';

import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { createClient as createServerClient } from '@/lib/supabase/server';

interface EntityAssignment {
  entity_id: string;
  can_register_expenses: boolean;
  can_register_incomes: boolean;
  can_view_totals: boolean;
  can_view_reports: boolean;
  can_manage_categories: boolean;
  can_manage_entity: boolean;
  can_invite_users: boolean;
}

// Esta función se ejecuta en el servidor y puede usar el service role key de forma segura
export async function inviteUserByEmail(
  email: string,
  role: 'admin' | 'employee',
  entityAssignments: EntityAssignment[]
) {
  // Verificar que existan las variables de entorno necesarias
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return {
      success: false,
      error: 'Configuración de Supabase incompleta. Verifica las variables de entorno.'
    };
  }

  // Crear cliente de Supabase con service role (solo funciona en servidor)
  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  // Obtener el usuario actual para registrar quién invitó
  const cookieStore = await cookies();
  const supabase = createServerClient(cookieStore);
  const { data: { user: currentUser } } = await supabase.auth.getUser();

  try {
    // 1. Invitar al usuario por email
    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002'}/accept-invite`,
    });

    if (inviteError) {
      return {
        success: false,
        error: inviteError.message
      };
    }

    if (!inviteData.user) {
      return {
        success: false,
        error: 'No se pudo crear el usuario'
      };
    }

    // 2. Obtener el role_id del rol seleccionado
    const { data: roleData, error: roleError } = await supabaseAdmin
      .from('roles')
      .select('id')
      .eq('name', role)
      .single();

    if (roleError || !roleData) {
      return {
        success: false,
        error: `No se encontró el rol: ${role}`
      };
    }

    // 3. Crear el profile con el role_id (sin entity_id)
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .upsert({
        id: inviteData.user.id,
        email: email,
        role_id: roleData.id,
      }, { onConflict: 'id' });

    if (profileError) {
      return {
        success: false,
        error: `Usuario invitado pero error al crear profile: ${profileError.message}`
      };
    }

    // 4. Crear asignaciones en entity_users
    if (entityAssignments.length > 0) {
      const entityUserRecords = entityAssignments.map(assignment => ({
        user_id: inviteData.user.id,
        entity_id: assignment.entity_id,
        can_register_expenses: assignment.can_register_expenses,
        can_register_incomes: assignment.can_register_incomes,
        can_view_totals: assignment.can_view_totals,
        can_view_reports: assignment.can_view_reports,
        can_manage_categories: assignment.can_manage_categories,
        can_manage_entity: assignment.can_manage_entity,
        can_invite_users: assignment.can_invite_users,
        invited_by: currentUser?.id || null,
      }));

      const { error: entityUsersError } = await supabaseAdmin
        .from('entity_users')
        .insert(entityUserRecords);

      if (entityUsersError) {
        return {
          success: false,
          error: `Usuario creado pero error al asignar entidades: ${entityUsersError.message}`
        };
      }
    }

    return {
      success: true,
      message: `Invitación enviada a ${email} con acceso a ${entityAssignments.length} entidad(es)`
    };

  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Error desconocido al invitar usuario'
    };
  }
}
