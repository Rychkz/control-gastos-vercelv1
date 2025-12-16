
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
import type { Income, Entity, ExpenseCategory } from '@/lib/types';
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


export default function MyIncomesPage() {
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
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

  const fetchIncomes = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    };

    // Fetch entities for mapping
    const { data: entitiesData } = await supabase.from('entities').select('*');
    if (entitiesData) {
      const mappedEntities = entitiesData.map(e => ({
        ...e,
        employeeCount: e.employee_count,
        totalExpenses: e.total_expenses
      }));
      setEntities(mappedEntities);
    }

    // Construir query con filtros (incluye join con categorías)
    let query = supabase
      .from('incomes')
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
        .select('entity_id')
        .eq('user_id', user.id)
        .eq('can_view_totals', true);

      if (entityUsersData && entityUsersData.length > 0) {
        const allowedEntityIds = entityUsersData.map((eu: any) => eu.entity_id);

        if (allowedEntityIds.length > 0) {
          query = query.in('entity_id', allowedEntityIds);
        } else {
          // Si no tiene entidades permitidas, no mostrar nada
          query = query.eq('entity_id', '00000000-0000-0000-0000-000000000000');
        }
      } else {
        // Si no tiene entidades permitidas, no mostrar nada
        query = query.eq('entity_id', '00000000-0000-0000-0000-000000000000');
      }
    }
    // Si es admin, no aplicar filtro de entidad (ve todos los ingresos)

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
      console.error('Error fetching incomes:', error);
      toast({ title: 'Error', description: 'No se pudieron cargar los ingresos.', variant: 'destructive' });
    } else {
      setIncomes(data as Income[]);
    }
    setLoading(false);
  };

  // Cargar categorías al inicio
  useEffect(() => {
    const fetchCategories = async () => {
      const { data } = await supabase.from('categories').select('*').in('tipo', ['ingreso', 'ambos']);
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

    fetchIncomes();

    const channel = supabase.channel('realtime incomes-user')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'incomes'
      }, (payload) => {
        fetchIncomes();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, selectedCategoryIds, dateRange, categories.length, permissions.isAdmin]);

  const handleDelete = async (id: string) => {
      const { error } = await supabase.from('incomes').delete().eq('id', id);

      if (error) {
          toast({ title: 'Error', description: 'No se pudo eliminar el ingreso.', variant: 'destructive' });
      } else {
          toast({ title: 'Éxito', description: 'Ingreso eliminado correctamente.' });
      }
  }

  const getEntityName = (entityId: string) => {
    const entity = entities.find(e => e.id === entityId);
    return entity ? entity.name : 'N/A';
  };

  const handleExportToExcel = () => {
    // Preparar datos para Excel
    const exportData = incomes.map((income: any) => ({
      'Descripción': income.description,
      'Categoría': income.categories?.name || 'Sin categoría',
      'Entidad': getEntityName(income.entity_id),
      'Monto': income.amount,
      'Fecha': income.created_at ? new Date(income.created_at).toLocaleDateString() : 'N/A'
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
    XLSX.utils.book_append_sheet(wb, ws, 'Mis Ingresos');

    // Generar archivo y descargar
    const fileName = `mis-ingresos-${new Date().toISOString().split('T')[0]}.xlsx`;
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
                <CardTitle>Mis Ingresos</CardTitle>
                <CardDescription>
                  Aquí puedes ver y gestionar todos los ingresos que has registrado.
                </CardDescription>
              </div>
              {incomes.length > 0 && (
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
              <p>Cargando ingresos...</p>
            ) : incomes.length === 0 ? (
                <p>Aún no has registrado ningún ingreso.</p>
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
                  {incomes.map((income: any) => (
                    <TableRow key={income.id}>
                      <TableCell className="font-medium">{income.description}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {income.categories?.name || 'Sin categoría'}
                        </Badge>
                      </TableCell>
                      <TableCell>{getEntityName(income.entity_id)}</TableCell>
                      <TableCell className="text-right">${income.amount.toFixed(2)}</TableCell>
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
                                Esta acción no se puede deshacer. Esto eliminará permanentemente el ingreso
                                de nuestros servidores.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(income.id)}>Continuar</AlertDialogAction>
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
