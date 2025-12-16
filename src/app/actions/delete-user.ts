'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function deleteUserAction(userId: string) {
  const supabase = await createClient();

  try {
    // Primero verificar que el usuario actual es admin
    const { data: { user: currentUser } } = await supabase.auth.getUser();

    if (!currentUser) {
      return { success: false, error: 'No estás autenticado' };
    }

    // Verificar que el usuario actual tiene permisos de admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('roles(name)')
      .eq('id', currentUser.id)
      .single();

    const roleName = (profile?.roles as any)?.name;
    if (roleName !== 'admin') {
      return { success: false, error: 'No tienes permisos para eliminar usuarios' };
    }

    // No permitir que el admin se elimine a sí mismo
    if (userId === currentUser.id) {
      return { success: false, error: 'No puedes eliminarte a ti mismo' };
    }

    // Eliminar de profiles primero (CASCADE eliminará entity_users)
    const { error: profileError } = await supabase
      .from('profiles')
      .delete()
      .eq('id', userId);

    if (profileError) {
      console.error('Error eliminando profile:', profileError);
      return { success: false, error: `Error eliminando perfil: ${profileError.message}` };
    }

    // Crear cliente admin para eliminar de Authentication
    const adminClient = createAdminClient();

    // Eliminar de Authentication usando admin API con service role
    const { error: authError } = await adminClient.auth.admin.deleteUser(userId);

    if (authError) {
      console.error('Error eliminando de Authentication:', authError);
      // Aunque falló en auth, el profile ya se eliminó
      return {
        success: true,
        warning: 'Se eliminó de la base de datos pero no de Authentication. Elimínalo manualmente desde el dashboard de Supabase.'
      };
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error en deleteUserAction:', error);
    return { success: false, error: error.message || 'Error desconocido al eliminar usuario' };
  }
}
