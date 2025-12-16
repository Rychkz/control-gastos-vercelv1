'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { createClient } from '@/lib/supabase/client';
import type { Entity } from '@/lib/types';
import { PlusCircle, Trash2, Pencil } from 'lucide-react';
import AddEntityForm from '@/components/add-entity-form';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/header';

export default function EntitiesCatalogPage() {
    const [allEntities, setAllEntities] = useState<Entity[]>([]);
    const [isAddEntityDialogOpen, setAddEntityDialogOpen] = useState(false);
    const [isEditEntityDialogOpen, setEditEntityDialogOpen] = useState(false);
    const [entityToDelete, setEntityToDelete] = useState<Entity | null>(null);
    const [entityToEdit, setEntityToEdit] = useState<Entity | null>(null);
    const supabase = createClient();
    const { toast } = useToast();

    const fetchEntities = async () => {
        const { data, error } = await supabase.from('entities').select('*').order('name');
        if (data) {
            const mappedData: Entity[] = data.map(e => ({
                ...e,
                id: e.id,
                name: e.name,
                employeeCount: e.employee_count,
                totalExpenses: e.total_expenses,
                parent_id: e.parent_id,
                children: []
            }));

            const entityMap = new Map(mappedData.map(e => [e.id, e]));

            mappedData.forEach(entity => {
                if (entity.parent_id) {
                    const parent = entityMap.get(entity.parent_id);
                    if (parent) {
                        parent.children = parent.children || [];
                        parent.children.push(entity);
                    }
                }
            });

            setAllEntities(mappedData);
        } else if (error) {
            console.error("Error fetching entities:", error.message);
        }
    };

    useEffect(() => {
        fetchEntities();
        const channel = supabase.channel('realtime entities')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'entities' }, () => {
                fetchEntities();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [supabase]);

    const handleEntityAdded = () => {
        fetchEntities();
        setAddEntityDialogOpen(false);
        setEditEntityDialogOpen(false);
        setEntityToEdit(null);
    }

    const handleEditClick = (entity: Entity) => {
        setEntityToEdit(entity);
        setEditEntityDialogOpen(true);
    }

    const handleDeleteEntity = async (entity: Entity) => {
        if (entity.children && entity.children.length > 0) {
            toast({
                title: 'No se puede eliminar',
                description: 'Esta entidad tiene sub-entidades asociadas. Elimine primero las sub-entidades.',
                variant: 'destructive'
            });
            return;
        }

        const { error } = await supabase.from('entities').delete().eq('id', entity.id);

        if (error) {
            toast({
                title: 'Error',
                description: `No se pudo eliminar la entidad: ${error.message}`,
                variant: 'destructive'
            });
        } else {
            toast({
                title: 'Entidad eliminada',
                description: `La entidad "${entity.name}" ha sido eliminada exitosamente.`
            });
            fetchEntities();
            setEntityToDelete(null);
        }
    }

    return (
        <div className="flex min-h-screen w-full flex-col">
            <Header />
            <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>Catálogo de Entidades</CardTitle>
                            <CardDescription>Administra las entidades del sistema</CardDescription>
                        </div>
                        <Dialog open={isAddEntityDialogOpen} onOpenChange={setAddEntityDialogOpen}>
                            <DialogTrigger asChild>
                                <Button>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Nueva Entidad
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Agregar Nueva Entidad</DialogTitle>
                                </DialogHeader>
                                <AddEntityForm onEntityAdded={handleEntityAdded} />
                            </DialogContent>
                        </Dialog>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nombre</TableHead>
                                    <TableHead>Entidad Padre</TableHead>
                                    <TableHead className="text-right">Empleados</TableHead>
                                    <TableHead className="text-right">Total Egresos</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {allEntities.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center text-muted-foreground">
                                            No hay entidades registradas
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    allEntities.map((entity) => {
                                        const parentEntity = entity.parent_id
                                            ? allEntities.find(e => e.id === entity.parent_id)
                                            : null;

                                        return (
                                            <TableRow key={entity.id}>
                                                <TableCell className="font-medium">{entity.name}</TableCell>
                                                <TableCell>{parentEntity ? parentEntity.name : '-'}</TableCell>
                                                <TableCell className="text-right">{entity.employeeCount || 0}</TableCell>
                                                <TableCell className="text-right">
                                                    ${(entity.totalExpenses || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleEditClick(entity)}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                        <Dialog>
                                                            <DialogTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() => setEntityToDelete(entity)}
                                                                >
                                                                    <Trash2 className="h-4 w-4 text-destructive" />
                                                                </Button>
                                                            </DialogTrigger>
                                                            <DialogContent>
                                                                <DialogHeader>
                                                                    <DialogTitle>¿Confirmar eliminación?</DialogTitle>
                                                                </DialogHeader>
                                                                <p>¿Está seguro que desea eliminar la entidad "{entity.name}"?</p>
                                                                <div className="flex justify-end gap-2 mt-4">
                                                                    <Button variant="outline" onClick={() => setEntityToDelete(null)}>
                                                                        Cancelar
                                                                    </Button>
                                                                    <Button variant="destructive" onClick={() => handleDeleteEntity(entity)}>
                                                                        Eliminar
                                                                    </Button>
                                                                </div>
                                                            </DialogContent>
                                                        </Dialog>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* Dialog de edición */}
                <Dialog open={isEditEntityDialogOpen} onOpenChange={setEditEntityDialogOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Editar Entidad</DialogTitle>
                        </DialogHeader>
                        <AddEntityForm
                            onEntityAdded={handleEntityAdded}
                            entityToEdit={entityToEdit}
                        />
                    </DialogContent>
                </Dialog>
            </main>
        </div>
    );
}
