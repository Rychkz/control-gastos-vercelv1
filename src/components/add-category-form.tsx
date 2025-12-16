
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ExpenseCategory } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { createClient } from '@/lib/supabase/client';

const formSchema = z.object({
  name: z.string().min(2, {
    message: 'El nombre debe tener al menos 2 caracteres.',
  }),
  description: z.string().optional(),
  tipo: z.enum(['gasto', 'ingreso', 'ambos'], {
    required_error: 'Debes seleccionar un tipo de categoría.',
  }),
});

interface AddCategoryFormProps {
  onCategoryAdded: (category: ExpenseCategory) => void;
  categoryToEdit?: ExpenseCategory | null;
}

const generateRandomColor = () => {
    const hue = Math.floor(Math.random() * 360);
    return `hsl(${hue}, 70%, 50%)`;
};

const hslToHex = (hsl: string): string => {
    const match = hsl.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
    if (!match) return '#3B82F6';

    const h = parseInt(match[1]) / 360;
    const s = parseInt(match[2]) / 100;
    const l = parseInt(match[3]) / 100;

    const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const r = Math.round(hue2rgb(p, q, h + 1/3) * 255);
    const g = Math.round(hue2rgb(p, q, h) * 255);
    const b = Math.round(hue2rgb(p, q, h - 1/3) * 255);

    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
};

export default function AddCategoryForm({ onCategoryAdded, categoryToEdit = null }: AddCategoryFormProps) {
  const { toast } = useToast();
  const supabase = createClient();
  const isEditing = !!categoryToEdit;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: categoryToEdit?.name || '',
      description: categoryToEdit?.description || '',
      tipo: categoryToEdit?.tipo || 'gasto',
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        toast({ title: 'Error', description: 'Debes iniciar sesión para realizar esta acción.', variant: 'destructive' });
        return;
    }

    if (isEditing && categoryToEdit) {
      // Editar categoría existente
      const { data, error } = await supabase
        .from('categories')
        .update({
          name: values.name,
          description: values.description || null,
          tipo: values.tipo,
        })
        .eq('id', categoryToEdit.id)
        .select()
        .single();

      if (error) {
        toast({
          title: 'Error',
          description: `Hubo un error al actualizar la categoría: ${error.message}`,
          variant: 'destructive'
        });
      } else {
        onCategoryAdded(data as ExpenseCategory);
        toast({
          title: 'Categoría Actualizada',
          description: `La categoría "${values.name}" ha sido actualizada.`,
        });
      }
    } else {
      // Agregar nueva categoría
      const newCategoryData = {
        name: values.name,
        description: values.description || null,
        tipo: values.tipo,
        user_id: user.id
      };

      const { data, error } = await supabase
        .from('categories')
        .insert([newCategoryData])
        .select()
        .single();

      if (error) {
        toast({
          title: 'Error',
          description: `Hubo un error al agregar la categoría: ${error.message}`,
          variant: 'destructive'
        });
      } else {
        onCategoryAdded(data as ExpenseCategory);
        toast({
          title: 'Categoría Añadida',
          description: `La categoría "${values.name}" ha sido agregada.`,
        });
        form.reset();
      }
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 py-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre de la Categoría</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Viajes" {...field} />
              </FormControl>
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
                <Textarea placeholder="Describe brevemente la categoría (opcional)" {...field} />
              </FormControl>
              <FormDescription>
                Agrega una breve descripción de esta categoría
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="tipo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo de Categoría</FormLabel>
              <Select onValueChange={field.onChange} value={field.value} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona el tipo" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="gasto">Gasto</SelectItem>
                  <SelectItem value="ingreso">Ingreso</SelectItem>
                  <SelectItem value="ambos">Ambos (Gasto e Ingreso)</SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>
                Define si esta categoría es para gastos, ingresos o ambos
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full">
          {isEditing ? 'Actualizar Categoría' : 'Añadir Categoría'}
        </Button>
      </form>
    </Form>
  );
}
