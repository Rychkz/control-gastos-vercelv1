'use client';

import * as React from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface DateRangePickerProps {
  value?: DateRange;
  onChange?: (range: DateRange | undefined) => void;
  className?: string;
}

export function DateRangePicker({
  value,
  onChange,
  className,
}: DateRangePickerProps) {
  const handleFromChange = (date: Date | undefined) => {
    onChange?.({
      from: date,
      to: value?.to,
    });
  };

  const handleToChange = (date: Date | undefined) => {
    onChange?.({
      from: value?.from,
      to: date,
    });
  };

  return (
    <div className={cn('grid grid-cols-2 gap-2', className)}>
      <div className="space-y-1">
        <label className="text-sm font-medium text-muted-foreground">Desde</label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant={'outline'}
              className={cn(
                'w-full justify-start text-left font-normal',
                !value?.from && 'text-muted-foreground'
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {value?.from ? (
                format(value.from, 'dd MMM yyyy', { locale: es })
              ) : (
                <span>Seleccionar</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={value?.from}
              onSelect={handleFromChange}
              initialFocus
              locale={es}
            />
          </PopoverContent>
        </Popover>
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium text-muted-foreground">Hasta</label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant={'outline'}
              className={cn(
                'w-full justify-start text-left font-normal',
                !value?.to && 'text-muted-foreground'
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {value?.to ? (
                format(value.to, 'dd MMM yyyy', { locale: es })
              ) : (
                <span>Seleccionar</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={value?.to}
              onSelect={handleToChange}
              initialFocus
              locale={es}
              disabled={(date) => {
                // Deshabilitar fechas anteriores a la fecha "desde"
                return value?.from ? date < value.from : false;
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
