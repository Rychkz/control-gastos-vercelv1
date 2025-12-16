'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';

import type { Role, Permission } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

const formSchema = z.object({
  name: z.string().min(2, {
    message: 'El nombre debe tener al menos 2 caracteres.',
  }),
  description: z.string().optional(),
  active: z.boolean().default(true),
  permissions: z.array(z.string()).min(1, {
    message: 'Debes seleccionar al menos un permiso.',
  }),
});

interface AddRoleFormProps {
  onRoleSaved: () => void;
  roleToEdit?: Role | null;
  permissions: Permission[];
  currentPermissions?: string[];
}

export default function AddRoleForm({
  onRoleSaved,
  roleToEdit,
  permissions,
  currentPermissions = []
}: AddRoleFormProps) {
  const { toast } = useToast();
  const supabase = createClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditing = !!roleToEdit;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: roleToEdit?.name || '',
      description: roleToEdit?.description || '',
      active: roleToEdit?.active ?? true,
      permissions: currentPermissions,
    },
  });

  // Agrupar permisos por recurso
  const groupedPermissions = permissions.reduce((acc, permission) => {
    if (!acc[permission.resource]) {
      acc[permission.resource] = [];
    }
    acc[permission.resource].push(permission);
    return acc;
  }, {} as Record<string, Permission[]>);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);

    try {
      let roleId: string;

      if (isEditing && roleToEdit) {
        // Actualizar rol existente
        const { error: updateError } = await supabase
          .from('roles')
          .update({
            name: values.name,
            description: values.description,
            active: values.active,
          })
          .eq('id', roleToEdit.id);

        if (updateError) {
          throw updateError;
        }

        roleId = roleToEdit.id;

        // Eliminar permisos anteriores
        const { error: deleteError } = await supabase
          .from('role_permissions')
          .delete()
          .eq('role_id', roleId);

        if (deleteError) {
          throw deleteError;
        }

        toast({
          title: 'Rol Actualizado',
          description: `El rol "${values.name}" ha sido actualizado.`,
        });
      } else {
        // Crear nuevo rol
        const { data: newRole, error: insertError } = await supabase
          .from('roles')
          .insert([{
            name: values.name,
            description: values.description,
            active: values.active,
          }])
          .select()
          .single();

        if (insertError) {
          throw insertError;
        }

        roleId = newRole.id;

        toast({
          title: 'Rol Creado',
          description: `El rol "${values.name}" ha sido creado exitosamente.`,
        });
      }

      // Insertar nuevos permisos
      const permissionsToInsert = values.permissions.map(permissionId => ({
        role_id: roleId,
        permission_id: permissionId,
      }));

      const { error: permissionsError } = await supabase
        .from('role_permissions')
        .insert(permissionsToInsert);

      if (permissionsError) {
        throw permissionsError;
      }

      form.reset();
      onRoleSaved();

    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Ocurrió un error al guardar el rol.',
        variant: 'destructive',
      });
    }

    setIsSubmitting(false);
  }

  const resourceLabels: Record<string, string> = {
    expenses: 'Gastos',
    incomes: 'Ingresos',
    categories: 'Categorías',
    entities: 'Entidades',
    users: 'Usuarios',
    dashboard: 'Dashboard',
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre del Rol</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Supervisor" {...field} />
              </FormControl>
              <FormDescription>
                Un nombre único para identificar el rol (ej: admin, employee, supervisor)
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descripción</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Descripción del rol y sus responsabilidades"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="active"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>
                  Rol Activo
                </FormLabel>
                <FormDescription>
                  Los roles inactivos no pueden ser asignados a usuarios
                </FormDescription>
              </div>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="permissions"
          render={() => (
            <FormItem>
              <div className="mb-4">
                <FormLabel className="text-base">Permisos del Rol</FormLabel>
                <FormDescription>
                  Selecciona los permisos que tendrá este rol
                </FormDescription>
              </div>

              <div className="space-y-6">
                {Object.entries(groupedPermissions).map(([resource, resourcePermissions]) => (
                  <div key={resource} className="rounded-lg border p-4">
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      {resourceLabels[resource] || resource}
                      <span className="text-xs text-muted-foreground font-normal">
                        ({resourcePermissions.length} permisos)
                      </span>
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {resourcePermissions.map((permission) => (
                        <FormField
                          key={permission.id}
                          control={form.control}
                          name="permissions"
                          render={({ field }) => {
                            return (
                              <FormItem
                                key={permission.id}
                                className="flex flex-row items-start space-x-3 space-y-0"
                              >
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(permission.id)}
                                    onCheckedChange={(checked) => {
                                      return checked
                                        ? field.onChange([...field.value, permission.id])
                                        : field.onChange(
                                            field.value?.filter(
                                              (value) => value !== permission.id
                                            )
                                          )
                                    }}
                                  />
                                </FormControl>
                                <div className="space-y-1 leading-none">
                                  <FormLabel className="text-sm font-normal cursor-pointer">
                                    {permission.name}
                                  </FormLabel>
                                  {permission.description && (
                                    <FormDescription className="text-xs">
                                      {permission.description}
                                    </FormDescription>
                                  )}
                                </div>
                              </FormItem>
                            )
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex flex-col-reverse sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => onRoleSaved()}
          >
            Cancelar
          </Button>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {isEditing ? 'Actualizar Rol' : 'Crear Rol'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
