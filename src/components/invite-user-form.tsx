'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Loader2, Plus, Trash2, Building2 } from 'lucide-react';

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

import type { Entity } from '@/lib/types';
import { inviteUserByEmail } from '@/app/actions/invite-user';

const entityAssignmentSchema = z.object({
  entity_id: z.string().min(1, 'Debes seleccionar una entidad'),
  can_register_expenses: z.boolean().default(true),
  can_register_incomes: z.boolean().default(false),
  can_view_totals: z.boolean().default(true),
});

const formSchema = z.object({
  email: z.string().email({
    message: 'Debe ser un email válido.',
  }),
  role: z.enum(['admin', 'employee'], {
    required_error: 'Debes seleccionar un rol.',
  }),
  entity_assignments: z.array(entityAssignmentSchema),
});

interface InviteUserFormProps {
  onUserInvited: () => void;
  entities: Entity[];
}

export default function InviteUserForm({ onUserInvited, entities }: InviteUserFormProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      role: 'employee',
      entity_assignments: [],
    },
  });

  const entityAssignments = form.watch('entity_assignments');
  const selectedEntityIds = entityAssignments.map(ea => ea.entity_id);
  const availableEntities = entities.filter(e => !selectedEntityIds.includes(e.id));

  const addEntity = () => {
    if (availableEntities.length === 0) return;

    const currentAssignments = form.getValues('entity_assignments');
    form.setValue('entity_assignments', [
      ...currentAssignments,
      {
        entity_id: '',
        can_register_expenses: true,
        can_register_incomes: false,
        can_view_totals: true,
      },
    ]);
  };

  const removeEntity = (index: number) => {
    const currentAssignments = form.getValues('entity_assignments');
    form.setValue(
      'entity_assignments',
      currentAssignments.filter((_, i) => i !== index)
    );
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);

    // Validar que cada asignación tenga al menos un permiso
    const invalidAssignments = values.entity_assignments.filter(ea => {
      return !ea.can_register_expenses &&
             !ea.can_register_incomes &&
             !ea.can_view_totals;
    });

    if (invalidAssignments.length > 0) {
      toast({
        title: 'Error',
        description: 'Cada entidad debe tener al menos un permiso asignado.',
        variant: 'destructive',
      });
      setIsSubmitting(false);
      return;
    }

    // Llamar al server action
    const result = await inviteUserByEmail(
      values.email,
      values.role,
      values.entity_assignments
    );

    if (result.success) {
      toast({
        title: 'Invitación Enviada',
        description: result.message,
      });
      form.reset();
      onUserInvited();
    } else {
      toast({
        title: 'Error',
        description: result.error,
        variant: 'destructive',
      });
    }

    setIsSubmitting(false);
  }

  const getEntityName = (entityId: string) => {
    return entities.find(e => e.id === entityId)?.name || '';
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="p-3 bg-muted rounded-md text-sm text-muted-foreground">
          El usuario recibirá un email de invitación con un enlace para crear su contraseña.
        </div>

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="usuario@ejemplo.com"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                El email al que se enviará la invitación
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="role"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Rol del Sistema</FormLabel>
              <Select onValueChange={field.onChange} value={field.value} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un rol" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="admin">Administrador</SelectItem>
                  <SelectItem value="employee">Empleado</SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>
                Los administradores tienen acceso global al sistema
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <FormLabel>Asignación de Entidades (Opcional)</FormLabel>
              <FormDescription>
                Asigna entidades y permisos específicos para cada una. Opcional para administradores.
              </FormDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addEntity}
              disabled={availableEntities.length === 0}
            >
              <Plus className="mr-2 h-4 w-4" />
              Agregar Entidad
            </Button>
          </div>

          {entityAssignments.length === 0 && (
            <div className="text-center py-8 border border-dashed rounded-lg">
              <Building2 className="mx-auto h-12 w-12 text-muted-foreground/50" />
              <p className="mt-2 text-sm text-muted-foreground">
                No hay entidades asignadas
              </p>
              <p className="text-xs text-muted-foreground">
                Opcional: Haz click en "Agregar Entidad" para asignar entidades específicas
              </p>
            </div>
          )}

          {entityAssignments.map((_, index) => (
            <Card key={index}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    Entidad {index + 1}
                    {entityAssignments[index].entity_id && (
                      <Badge variant="secondary">
                        {getEntityName(entityAssignments[index].entity_id)}
                      </Badge>
                    )}
                  </CardTitle>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeEntity(index)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name={`entity_assignments.${index}.entity_id`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Entidad</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona una entidad" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {availableEntities.map((entity) => (
                            <SelectItem key={entity.id} value={entity.id}>
                              {entity.name}
                            </SelectItem>
                          ))}
                          {field.value && !availableEntities.find(e => e.id === field.value) && (
                            <SelectItem value={field.value}>
                              {getEntityName(field.value)}
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-3">
                  <FormLabel>Permisos en esta Entidad</FormLabel>
                  <div className="grid grid-cols-1 gap-3">
                    <FormField
                      control={form.control}
                      name={`entity_assignments.${index}.can_register_expenses`}
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-normal">
                              Registrar gastos
                            </FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`entity_assignments.${index}.can_register_incomes`}
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-normal">
                              Registrar ingresos
                            </FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`entity_assignments.${index}.can_view_totals`}
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-normal">
                              Ver totales
                            </FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          <FormMessage>{form.formState.errors.entity_assignments?.message}</FormMessage>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => onUserInvited()}
          >
            Cancelar
          </Button>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Enviar Invitación
          </Button>
        </div>
      </form>
    </Form>
  );
}
