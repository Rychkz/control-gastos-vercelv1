'use client';

import * as React from 'react';
import { Check, Filter } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { ExpenseCategory } from '@/lib/types';

interface CategoryFilterProps {
  categories: ExpenseCategory[];
  selectedCategoryIds: string[];
  onChange: (categoryIds: string[]) => void;
  className?: string;
}

export function CategoryFilter({
  categories,
  selectedCategoryIds,
  onChange,
  className,
}: CategoryFilterProps) {
  const [open, setOpen] = React.useState(false);

  const handleToggleCategory = (categoryId: string) => {
    if (selectedCategoryIds.includes(categoryId)) {
      onChange(selectedCategoryIds.filter((id) => id !== categoryId));
    } else {
      onChange([...selectedCategoryIds, categoryId]);
    }
  };

  const handleSelectAll = () => {
    if (selectedCategoryIds.length === categories.length) {
      onChange([]);
    } else {
      onChange(categories.map((cat) => cat.id));
    }
  };

  const allSelected = selectedCategoryIds.length === categories.length;
  const someSelected = selectedCategoryIds.length > 0 && selectedCategoryIds.length < categories.length;

  // Ordenar categorías alfabéticamente
  const sortedCategories = [...categories].sort((a, b) =>
    a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })
  );

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">Categorías</label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn('w-full justify-between', className)}
          >
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4" />
              {selectedCategoryIds.length === 0 || allSelected
                ? 'Todas las categorías'
                : `${selectedCategoryIds.length} categoría${selectedCategoryIds.length > 1 ? 's' : ''} seleccionada${selectedCategoryIds.length > 1 ? 's' : ''}`}
            </div>
          </Button>
        </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <div className="p-4 space-y-4">
          <div className="flex items-center space-x-2 pb-2 border-b">
            <Checkbox
              id="select-all"
              checked={allSelected}
              onCheckedChange={handleSelectAll}
              className={cn(someSelected && 'data-[state=checked]:bg-muted')}
            />
            <Label
              htmlFor="select-all"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Todas las categorías
            </Label>
          </div>
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {sortedCategories.map((category) => (
              <div key={category.id} className="flex items-center space-x-2">
                <Checkbox
                  id={category.id}
                  checked={selectedCategoryIds.includes(category.id)}
                  onCheckedChange={() => handleToggleCategory(category.id)}
                />
                <Label
                  htmlFor={category.id}
                  className="text-sm font-normal leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex-1"
                >
                  {category.name.charAt(0).toUpperCase() + category.name.slice(1)}
                </Label>
              </div>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
    </div>
  );
}
