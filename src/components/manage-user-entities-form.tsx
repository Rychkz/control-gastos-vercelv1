'use client';

import { useState, useEffect } from 'react';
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
import { createClient } from '@/lib/supabase/client';

import type { Entity } from '@/lib/types';

const entityAssignmentSchema = z.object({
  id: z.string().optional(), // Para editar existentes
  entity_id: z.string().min(1, 'Debes seleccionar una entidad'),
  can_register_expenses: z.boolean().default(true),
  can_register_incomes: z.boolean().default(false),
  can_view_totals: z.boolean().default(true),
  _action: z.enum(['keep', 'delete', 'add']).default('keep'), // Para tracking de cambios
});

const formSchema = z.object({
  entity_assignments: z.array(entityAssignmentSchema),
});

interface ManageUserEntitiesFormProps {
  user: {
    id: string;
    email?: string;
    entity_assignments?: any[];
  };
  entities: Entity[];
  onEntitiesUpdated: () => void;
}

export default function ManageUserEntitiesForm({
  user,
  entities,
  onEntitiesUpdated,
}: ManageUserEntitiesFormProps) {
  const { toast } = useToast();
  const supabase = createClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      entity_assignments: user.entity_assignments?.map(ea => ({
        id: ea.id,
        entity_id: ea.entity_id,
        can_register_expenses: ea.can_register_expenses,
        can_register_incomes: ea.can_register_incomes,
        can_view_totals: ea.can_view_totals,
        _action: 'keep' as const,
      })) || [],
    },
  });

  const entityAssignments = form.watch('entity_assignments');
  const activeAssignments = entityAssignments.filter(ea => ea._action !== 'delete');
  const selectedEntityIds = activeAssignments.map(ea => ea.entity_id);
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
        _action: 'add' as const,
      },
    ]);
  };

  const removeEntity = (index: number) => {
    const currentAssignments = form.getValues('entity_assignments');
    const assignment = currentAssignments[index];

    if (assignment.id) {
      // Si tiene ID, marcarlo para eliminación
      currentAssignments[index]._action = 'delete';
      form.setValue('entity_assignments', [...currentAssignments]);
    } else {
      // Si no tiene ID (es nuevo), simplemente removerlo
      form.setValue(
        'entity_assignments',
        currentAssignments.filter((_, i) => i !== index)
      );
    }
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);

    try {
      const toDelete = values.entity_assignments.filter(ea => ea._action === 'delete' && ea.id);
      const toUpdate = values.entity_assignments.filter(ea => ea._action === 'keep' && ea.id);
      const toInsert = values.entity_assignments.filter(ea => ea._action === 'add');

      // Eliminar asignaciones marcadas
      if (toDelete.length > 0) {
        const deleteIds = toDelete.map(ea => ea.id);
        const { error: deleteError } = await supabase
          .from('entity_users')
          .delete()
          .in('id', deleteIds);

        if (deleteError) throw deleteError;
      }

      // Actualizar asignaciones existentes
      for (const assignment of toUpdate) {
        const { error: updateError } = await supabase
          .from('entity_users')
          .update({
            can_register_expenses: assignment.can_register_expenses,
            can_register_incomes: assignment.can_register_incomes,
            can_view_totals: assignment.can_view_totals,
          })
          .eq('id', assignment.id);

        if (updateError) throw updateError;
      }

      // Insertar nuevas asignaciones
      if (toInsert.length > 0) {
        const { data: { user: currentUser } } = await supabase.auth.getUser();

        const newAssignments = toInsert.map(assignment => ({
          user_id: user.id,
          entity_id: assignment.entity_id,
          can_register_expenses: assignment.can_register_expenses,
          can_register_incomes: assignment.can_register_incomes,
          can_view_totals: assignment.can_view_totals,
          invited_by: currentUser?.id,
        }));

        const { error: insertError } = await supabase
          .from('entity_users')
          .insert(newAssignments);

        if (insertError) throw insertError;
      }

      toast({
        title: 'Permisos Actualizados',
        description: `Los permisos de ${user.email} han sido actualizados.`,
      });

      onEntitiesUpdated();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Ocurrió un error al actualizar los permisos.',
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
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <FormLabel>Entidades Asignadas</FormLabel>
              <FormDescription>
                Gestiona las entidades y permisos de este usuario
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

          {activeAssignments.length === 0 && (
            <div className="text-center py-8 border border-dashed rounded-lg">
              <Building2 className="mx-auto h-12 w-12 text-muted-foreground/50" />
              <p className="mt-2 text-sm text-muted-foreground">
                No hay entidades asignadas
              </p>
              <p className="text-xs text-muted-foreground">
                Haz click en "Agregar Entidad" para comenzar
              </p>
            </div>
          )}

          {entityAssignments.map((assignment, index) => {
            if (assignment._action === 'delete') return null;

            return (
              <Card key={index}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Building2 className="h-4 w-4" />
                      {assignment.entity_id && (
                        <Badge variant="secondary">
                          {getEntityName(assignment.entity_id)}
                        </Badge>
                      )}
                      {!assignment.entity_id && 'Nueva Entidad'}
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
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                          disabled={assignment._action === 'keep'} // No cambiar entidad en edición
                        >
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
                        {assignment._action === 'keep' && (
                          <FormDescription className="text-xs">
                            No puedes cambiar la entidad. Elimina y agrega una nueva si es necesario.
                          </FormDescription>
                        )}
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
            );
          })}
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => onEntitiesUpdated()}
          >
            Cancelar
          </Button>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Guardar Cambios
          </Button>
        </div>
      </form>
    </Form>
  );
}
