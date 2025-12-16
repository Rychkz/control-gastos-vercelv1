

'use client';

import { useState, useEffect } from 'react';
import Header from '@/components/header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Trash2, FileDown } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import * as XLSX from 'xlsx';
import type { Expense, ExpenseCategory } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { CategoryFilter } from '@/components/ui/category-filter';
import { DateRange } from 'react-day-picker';
import { startOfMonth, endOfMonth } from 'date-fns';
import { usePermissions } from '@/hooks/use-permissions';


export default function MyExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const { toast } = useToast();
  const permissions = usePermissions();

  // Estados para filtros
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date())
  });

  const fetchExpenses = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    };

    // Construir query con filtros (incluye join con categorías)
    let query = supabase
      .from('expenses')
      .select(`
        *,
        categories (
          id,
          name
        )
      `);

    // Si NO es admin, filtrar por entidades donde can_view_totals = true
    if (!permissions.isAdmin) {
      const { data: entityUsersData } = await supabase
        .from('entity_users')
        .select('entities(name)')
        .eq('user_id', user.id)
        .eq('can_view_totals', true);

      if (entityUsersData && entityUsersData.length > 0) {
        const allowedEntityNames = entityUsersData
          .map((eu: any) => eu.entities?.name)
          .filter(Boolean);

        if (allowedEntityNames.length > 0) {
          query = query.in('entity', allowedEntityNames);
        } else {
          // Si no tiene entidades permitidas, no mostrar nada
          query = query.eq('entity', '__NO_ENTITY__');
        }
      } else {
        // Si no tiene entidades permitidas, no mostrar nada
        query = query.eq('entity', '__NO_ENTITY__');
      }
    }
    // Si es admin, no aplicar filtro de entidad (ve todos los gastos)

    // Aplicar filtro de categorías
    if (categories.length > 0 && selectedCategoryIds.length === 0) {
      // Si las categorías ya cargaron y no hay ninguna seleccionada, no mostrar nada
      query = query.in('category_id', ['00000000-0000-0000-0000-000000000000']);
    } else if (selectedCategoryIds.length > 0 && selectedCategoryIds.length < categories.length) {
      // Si hay algunas categorías seleccionadas (pero no todas), filtrar por ellas
      query = query.in('category_id', selectedCategoryIds);
    }
    // Si las categorías no han cargado (categories.length === 0) o todas están seleccionadas, no aplicar filtro

    // Aplicar filtro de fechas
    if (dateRange?.from) {
      query = query.gte('created_at', dateRange.from.toISOString());
    }
    if (dateRange?.to) {
      const endDate = new Date(dateRange.to);
      endDate.setHours(23, 59, 59, 999);
      query = query.lte('created_at', endDate.toISOString());
    }

    query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching expenses:', error);
      toast({ title: 'Error', description: 'No se pudieron cargar los gastos.', variant: 'destructive' });
    } else {
      setExpenses(data as Expense[]);
    }
    setLoading(false);
  };

  // Cargar categorías al inicio
  useEffect(() => {
    const fetchCategories = async () => {
      const { data } = await supabase.from('categories').select('*').in('tipo', ['gasto', 'ambos']);
      if (data) {
        setCategories(data);
        // Seleccionar todas las categorías por defecto
        setSelectedCategoryIds(data.map(cat => cat.id));
      }
    };
    fetchCategories();
  }, [supabase]);

  useEffect(() => {
    // No ejecutar fetch hasta que las categorías y permisos estén cargados
    if (categories.length === 0 || permissions.loading) {
      return;
    }

    fetchExpenses();

    const channel = supabase.channel('realtime expenses-user')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'expenses'
      }, (payload) => {
        // A simple refetch might be inefficient but is reliable.
        // For optimization, one could check payload and update state directly.
        fetchExpenses();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, selectedCategoryIds, dateRange, categories.length, permissions.isAdmin]);

  const handleDelete = async (id: string) => {
      const { error } = await supabase.from('expenses').delete().eq('id', id);

      if (error) {
          toast({ title: 'Error', description: 'No se pudo eliminar el gasto.', variant: 'destructive' });
      } else {
          toast({ title: 'Éxito', description: 'Gasto eliminado correctamente.' });
          // No need to manually filter, realtime subscription will trigger a refetch
      }
  }

  const handleExportToExcel = () => {
    // Preparar datos para Excel
    const exportData = expenses.map((expense: any) => ({
      'Descripción': expense.description,
      'Categoría': expense.categories?.name || 'Sin categoría',
      'Entidad': expense.entity,
      'Monto': expense.amount,
      'Fecha': expense.created_at ? new Date(expense.created_at).toLocaleDateString() : 'N/A'
    }));

    // Crear workbook y worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportData);

    // Ajustar ancho de columnas
    const colWidths = [
      { wch: 30 }, // Descripción
      { wch: 15 }, // Categoría
      { wch: 20 }, // Entidad
      { wch: 12 }, // Monto
      { wch: 12 }, // Fecha
    ];
    ws['!cols'] = colWidths;

    // Agregar worksheet al workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Mis Gastos');

    // Generar archivo y descargar
    const fileName = `mis-gastos-${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);

    toast({ title: 'Éxito', description: 'Archivo Excel descargado correctamente.' });
  };

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header />
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle>Mis Gastos</CardTitle>
                <CardDescription>
                  Aquí puedes ver y gestionar todos los gastos que has registrado.
                </CardDescription>
              </div>
              {expenses.length > 0 && (
                <Button onClick={handleExportToExcel} variant="outline" className="gap-2">
                  <FileDown className="h-4 w-4" />
                  Exportar a Excel
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Filtros */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DateRangePicker
                value={dateRange}
                onChange={setDateRange}
              />
              <CategoryFilter
                categories={categories}
                selectedCategoryIds={selectedCategoryIds}
                onChange={setSelectedCategoryIds}
              />
            </div>

            {loading ? (
              <p>Cargando gastos...</p>
            ) : expenses.length === 0 ? (
                <p>Aún no has registrado ningún gasto.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Descripción</TableHead>
                    <TableHead>Categoría</TableHead>
                    <TableHead>Entidad</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((expense: any) => (
                    <TableRow key={expense.id}>
                      <TableCell className="font-medium">{expense.description}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {expense.categories?.name || 'Sin categoría'}
                        </Badge>
                      </TableCell>
                       <TableCell>{expense.entity}</TableCell>
                      <TableCell className="text-right">${expense.amount.toFixed(2)}</TableCell>
                       <TableCell className="text-right">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Esta acción no se puede deshacer. Esto eliminará permanentemente el gasto
                                de nuestros servidores.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(expense.id)}>Continuar</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
