'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { createClient } from '@/lib/supabase/client';
import type { ExpenseCategory } from '@/lib/types';
import { PlusCircle, Trash2, Pencil } from 'lucide-react';
import AddCategoryForm from '@/components/add-category-form';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/header';

export default function CategoriesCatalogPage() {
    const [categories, setCategories] = useState<ExpenseCategory[]>([]);
    const [isAddCategoryDialogOpen, setAddCategoryDialogOpen] = useState(false);
    const [isEditCategoryDialogOpen, setEditCategoryDialogOpen] = useState(false);
    const [categoryToDelete, setCategoryToDelete] = useState<ExpenseCategory | null>(null);
    const [categoryToEdit, setCategoryToEdit] = useState<ExpenseCategory | null>(null);
    const supabase = createClient();
    const { toast } = useToast();

    const fetchCategories = async () => {
        const { data, error } = await supabase.from('categories').select('*').order('name');
        if (data) {
            setCategories(data as ExpenseCategory[]);
        } else if (error) {
            console.error("Error fetching categories:", error.message);
        }
    };

    useEffect(() => {
        fetchCategories();
        const channel = supabase.channel('realtime categories')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
                fetchCategories();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [supabase]);

    const handleCategoryAdded = () => {
        fetchCategories();
        setAddCategoryDialogOpen(false);
        setEditCategoryDialogOpen(false);
        setCategoryToEdit(null);
    }

    const handleEditClick = (category: ExpenseCategory) => {
        setCategoryToEdit(category);
        setEditCategoryDialogOpen(true);
    }

    const handleDeleteCategory = async (category: ExpenseCategory) => {
        const { error } = await supabase.from('categories').delete().eq('id', category.id);

        if (error) {
            toast({
                title: 'Error',
                description: `No se pudo eliminar la categoría: ${error.message}`,
                variant: 'destructive'
            });
        } else {
            toast({
                title: 'Categoría eliminada',
                description: `La categoría "${category.name}" ha sido eliminada exitosamente.`
            });
            fetchCategories();
            setCategoryToDelete(null);
        }
    }

    return (
        <div className="flex min-h-screen w-full flex-col">
            <Header />
            <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>Catálogo de Categorías</CardTitle>
                            <CardDescription>Administra las categorías de gastos del sistema</CardDescription>
                        </div>
                        <Dialog open={isAddCategoryDialogOpen} onOpenChange={setAddCategoryDialogOpen}>
                            <DialogTrigger asChild>
                                <Button>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Nueva Categoría
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Agregar Nueva Categoría</DialogTitle>
                                </DialogHeader>
                                <AddCategoryForm onCategoryAdded={handleCategoryAdded} />
                            </DialogContent>
                        </Dialog>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nombre</TableHead>
                                    <TableHead>Descripción</TableHead>
                                    <TableHead>Tipo</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {categories.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                                            No hay categorías registradas
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    categories.map((category) => {
                                        const tipoLabel = {
                                            'gasto': 'Gasto',
                                            'ingreso': 'Ingreso',
                                            'ambos': 'Ambos'
                                        }[category.tipo] || 'N/A';

                                        const tipoVariant = {
                                            'gasto': 'destructive',
                                            'ingreso': 'default',
                                            'ambos': 'secondary'
                                        }[category.tipo] || 'outline';

                                        return (
                                            <TableRow key={category.id}>
                                                <TableCell className="font-medium">{category.name}</TableCell>
                                                <TableCell className="max-w-md truncate">
                                                    {category.description || '-'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant={tipoVariant as any}>
                                                        {tipoLabel}
                                                    </Badge>
                                                </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleEditClick(category)}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Dialog>
                                                        <DialogTrigger asChild>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() => setCategoryToDelete(category)}
                                                            >
                                                                <Trash2 className="h-4 w-4 text-destructive" />
                                                            </Button>
                                                        </DialogTrigger>
                                                        <DialogContent>
                                                            <DialogHeader>
                                                                <DialogTitle>¿Confirmar eliminación?</DialogTitle>
                                                            </DialogHeader>
                                                            <p>¿Está seguro que desea eliminar la categoría "{category.name}"?</p>
                                                            <div className="flex justify-end gap-2 mt-4">
                                                                <Button variant="outline" onClick={() => setCategoryToDelete(null)}>
                                                                    Cancelar
                                                                </Button>
                                                                <Button variant="destructive" onClick={() => handleDeleteCategory(category)}>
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
                <Dialog open={isEditCategoryDialogOpen} onOpenChange={setEditCategoryDialogOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Editar Categoría</DialogTitle>
                        </DialogHeader>
                        <AddCategoryForm
                            onCategoryAdded={handleCategoryAdded}
                            categoryToEdit={categoryToEdit}
                        />
                    </DialogContent>
                </Dialog>
            </main>
        </div>
    );
}
