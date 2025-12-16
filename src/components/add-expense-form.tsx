
'use client';

import { useState, useEffect, useRef } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Loader2, Camera, X as XIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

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
import { useToast } from '@/hooks/use-toast';

import { suggestExpenseCategory } from '@/ai/flows/suggest-expense-category';
import type { ExpenseCategory, Entity, Profile } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';
import { usePermissions } from '@/hooks/use-permissions';

const formSchema = z.object({
  description: z.string().min(2, {
    message: 'La descripción debe tener al menos 2 caracteres.',
  }),
  amount: z.coerce.number().positive({
    message: 'El monto debe ser un número positivo.',
  }),
  category_id: z.string().min(1, { message: 'Por favor, seleccione una categoría.' }),
  entity: z.string().optional(),
  receipt: z.instanceof(File).optional(),
});

export default function AddExpenseForm() {
  const router = useRouter();
  const { toast } = useToast();
  const supabase = createClient();
  const permissions = usePermissions();
  const [profile, setProfile] = useState<Profile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);


  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      description: '',
      amount: 0,
      category_id: '',
      entity: '',
    },
  });
  
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [userEntity, setUserEntity] = useState<Entity | null>(null);
  
  useEffect(() => {
    const fetchInitialData = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data: profileData } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

        if (profileData) {
            setProfile(profileData);
        }

        const { data: categoriesData } = await supabase
            .from('categories')
            .select('*')
            .in('tipo', ['gasto', 'ambos']);
        if (categoriesData) setCategories(categoriesData);

        // Si es admin, obtener TODAS las entidades
        if (permissions.isAdmin) {
            const { data: allEntitiesData } = await supabase
                .from('entities')
                .select('*')
                .order('name');

            if (allEntitiesData) {
                const mappedEntities = allEntitiesData.map(e => ({
                    ...e,
                    employeeCount: e.employee_count,
                    totalExpenses: e.total_expenses
                }));
                setEntities(mappedEntities);
            }
        } else {
            // Si NO es admin, obtener solo sus entidades asignadas
            console.log('Fetching entity_users for user:', user.id);

            const { data: userEntitiesData, error: entityError } = await supabase
                .from('entity_users')
                .select(`
                    entity_id,
                    can_register_expenses,
                    entities (
                        id,
                        name,
                        employee_count,
                        total_expenses
                    )
                `)
                .eq('user_id', user.id)
                .eq('can_register_expenses', true);

            console.log('entity_users query result:', {
                data: userEntitiesData,
                error: entityError,
                count: userEntitiesData?.length
            });

            if (entityError) {
                console.error('Error fetching entity_users:', entityError);
            }

            if (userEntitiesData && userEntitiesData.length > 0) {
                const mappedEntities = userEntitiesData
                    .filter(ue => ue.entities)
                    .map(ue => ({
                        ...ue.entities,
                        employeeCount: ue.entities.employee_count,
                        totalExpenses: ue.entities.total_expenses
                    }));

                console.log('Mapped entities:', mappedEntities);
                setEntities(mappedEntities);

                // Si solo tiene una entidad, seleccionarla automáticamente
                if (mappedEntities.length === 1) {
                    form.setValue('entity', mappedEntities[0].name);
                }
            } else {
                console.warn('No entities found for user');
                setEntities([]);
            }
        }
    }
    fetchInitialData();
  }, [supabase, form, permissions.isAdmin]);

  async function handleGetSuggestions() {
    const description = form.getValues('description');
    const amount = form.getValues('amount');
    if (!description || description.length < 5 || !amount) {
      setSuggestions([]);
      return;
    }
    
    setIsLoadingSuggestions(true);
    try {
      const result = await suggestExpenseCategory({ description, amount: Number(amount) });
      const validSuggestions = result.categorySuggestions.filter(cat => categories.some(c => c.name === cat));
      setSuggestions(validSuggestions);
    } catch (error) {
      console.error('Error getting suggestions:', error);
      setSuggestions([]);
    } finally {
      setIsLoadingSuggestions(false);
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      form.setValue('receipt', file, { shouldValidate: true });
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearReceipt = () => {
    form.setValue('receipt', undefined, { shouldValidate: true });
    setReceiptPreview(null);
    if(fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };


  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !profile) {
        toast({ title: 'Error', description: 'Debes iniciar sesión para registrar un gasto.', variant: 'destructive' });
        setIsSubmitting(false);
        return;
    }

    let receiptUrl: string | undefined = undefined;

    if (values.receipt) {
        const file = values.receipt;
        const fileExt = file.name.split('.').pop();
        const fileName = `${user.id}-${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        const { error: uploadError } = await supabase.storage.from('receipts').upload(filePath, file);

        if (uploadError) {
            toast({ title: 'Error al subir imagen', description: uploadError.message, variant: 'destructive' });
            setIsSubmitting(false);
            return;
        }

        const { data: urlData } = supabase.storage.from('receipts').getPublicUrl(filePath);
        receiptUrl = urlData.publicUrl;
    }
    
    const expenseData: {
      description: string;
      amount: number;
      category_id: string;
      entity: string;
      user_id: string;
      receipt_url?: string;
    } = {
        description: values.description,
        amount: values.amount,
        category_id: values.category_id,
        entity: '',
        user_id: user.id,
    };

    if (receiptUrl) {
      expenseData.receipt_url = receiptUrl;
    }

    if (!values.entity) {
        toast({ title: 'Error', description: 'Debe seleccionar una entidad.', variant: 'destructive' });
        setIsSubmitting(false);
        return;
    }
    expenseData.entity = values.entity;
    
    const { error } = await supabase.from('expenses').insert([expenseData]);
    
    if (error) {
        toast({
            title: 'Error',
            description: `Hubo un error al registrar el gasto: ${error.message}`,
            variant: 'destructive',
        });
    } else {
        const categoryName = categories.find(c => c.id === values.category_id)?.name || 'la categoría seleccionada';
        toast({
          title: 'Gasto Registrado',
          description: `El gasto de $${values.amount} en ${categoryName} ha sido registrado.`,
        });
        form.reset();
        setSuggestions([]);
        // Si solo tiene una entidad, pre-seleccionarla de nuevo
        if (entities.length === 1) {
            form.setValue('entity', entities[0].name);
        }
        router.push('/');
    }
    setIsSubmitting(false);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Monto</FormLabel>
              <FormControl>
                <Input type="number" placeholder="0.00" {...field} />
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
                <Input placeholder="Ej: Almuerzo con cliente" {...field} onBlur={handleGetSuggestions} />
              </FormControl>
              <FormDescription>
                Sea descriptivo para obtener mejores sugerencias de categoría.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="category_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Categoría</FormLabel>
              <Select onValueChange={field.onChange} value={field.value} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccione una categoría" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name.charAt(0).toUpperCase() + cat.name.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isLoadingSuggestions && (
                <div className='flex items-center text-sm text-muted-foreground mt-2'>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Buscando sugerencias...
                </div>
              )}
              {suggestions.length > 0 && !isLoadingSuggestions && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <span className="text-sm text-muted-foreground mr-2">Sugerencias:</span>
                  {suggestions.map((suggestion) => {
                    const category = categories.find(c => c.name === suggestion);
                    if (!category) return null;
                    return (
                      <Button
                        key={suggestion}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          form.setValue('category_id', category.id);
                        }}
                      >
                        {suggestion.charAt(0).toUpperCase() + suggestion.slice(1)}
                      </Button>
                    );
                  })}
                </div>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="entity"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Entidad</FormLabel>
              {entities.length > 0 ? (
                <Select onValueChange={field.onChange} value={field.value} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione una entidad" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {entities.map((entity) => (
                      <SelectItem key={entity.id} value={entity.name}>
                        {entity.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="text-sm text-destructive p-3 border border-destructive rounded-md">
                  No tienes entidades asignadas para registrar gastos. Contacta a un administrador.
                </div>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="receipt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Comprobante</FormLabel>
                <FormControl>
                    <div className="flex items-center gap-4">
                        <Input 
                            type="file" 
                            accept="image/*"
                            capture="environment"
                            onChange={handleFileChange}
                            className="hidden"
                            ref={fileInputRef}
                        />
                        <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <Camera className="mr-2 h-4 w-4" />
                            Capturar / Subir
                        </Button>
                    </div>
              </FormControl>

                {receiptPreview && (
                    <div className="mt-4 relative w-48 h-48 border rounded-md">
                        <Image
                            src={receiptPreview}
                            alt="Vista previa del comprobante"
                            layout="fill"
                            objectFit="cover"
                            className="rounded-md"
                        />
                        <Button 
                            type="button" 
                            variant="destructive" 
                            size="icon" 
                            className="absolute -top-2 -right-2 h-6 w-6 rounded-full"
                            onClick={clearReceipt}
                        >
                            <XIcon className="h-4 w-4" />
                        </Button>
                    </div>
                )}

              <FormDescription>
                Toma una foto del ticket o súbelo desde tu galería. (Opcional)
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <div className="flex flex-col-reverse sm:flex-row gap-2">
            <Button 
                type="button" 
                variant="outline" 
                className="w-full"
                onClick={() => router.push(profile?.role === 'admin' ? '/' : '/my-expenses')}
            >
                Cancelar
            </Button>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Registrar Gasto
            </Button>
        </div>
      </form>
    </Form>
  );
}
