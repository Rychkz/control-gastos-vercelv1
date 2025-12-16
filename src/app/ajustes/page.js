'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button'; // Usamos tu botón existente
import { User, Mail, Save, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function AjustesPage() {
  const supabase = createClient();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  // 1. Cargar datos del usuario al entrar
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        setEmail(user.email);
        // Intentamos obtener el nombre de los metadatos del usuario
        setFullName(user.user_metadata?.full_name || '');
      }
      setLoading(false);
    };

    getUser();
  }, [supabase]);

  // 2. Guardar cambios en Supabase
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: fullName },
      });

      if (error) throw error;
      
      alert('¡Perfil actualizado correctamente!');
      router.refresh(); // Refresca para actualizar datos en el header si es necesario
      
    } catch (error) {
      alert('Error al actualizar: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50 p-6 md:p-10">
      <div className="mx-auto max-w-2xl">
        
        {/* Encabezado de la sección */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Configuración</h1>
          <p className="text-muted-foreground mt-2">
            Administra la información de tu cuenta y preferencias.
          </p>
        </div>

        {/* Tarjeta del Formulario */}
        <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
          
          {/* Cabecera de la tarjeta */}
          <div className="border-b bg-gray-50/50 p-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Información Personal
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Esta información será visible en tu perfil.
            </p>
          </div>

          <div className="p-6">
            <form onSubmit={handleUpdateProfile} className="space-y-6">
              
              {/* Sección de Avatar (Visual por ahora) */}
              <div className="flex items-center gap-6 mb-6">
                <div className="h-20 w-20 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-2xl font-bold border-4 border-white shadow-sm">
                  {fullName ? fullName.charAt(0).toUpperCase() : userIcon()}
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">Tu Foto</h3>
                  <p className="text-xs text-gray-500 mb-2">Esto se mostrará en tu barra de navegación.</p>
                  <Button type="button" variant="outline" size="sm" disabled>
                    Cambiar foto (Próximamente)
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {/* Campo Nombre */}
                <div className="col-span-2">
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 mb-2 block">
                    Nombre Completo
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. Juan Pérez"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>

                {/* Campo Email */}
                <div className="col-span-2">
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 mb-2 block">
                    Correo Electrónico
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      disabled
                      className="flex h-10 w-full pl-10 rounded-md border border-input bg-gray-100 px-3 py-2 text-sm text-gray-500 cursor-not-allowed"
                    />
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">
                    El correo electrónico no se puede cambiar por seguridad.
                  </p>
                </div>
              </div>

              {/* Botón de Guardar */}
              <div className="pt-4 flex justify-end">
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Guardar Cambios
                    </>
                  )}
                </Button>
              </div>

            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper simple para el icono si no hay nombre
function userIcon() {
    return <User className="h-8 w-8" />;
}