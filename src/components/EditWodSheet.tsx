import { useState, useEffect } from 'react';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from './ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Checkbox } from './ui/checkbox';
import { Plus, X, Check, ChevronsUpDown } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { cn } from './ui/utils';
import { AddMovementSheet } from './AddMovementSheet';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';

interface Movement {
  name: string;
  category?: string;
  isMax?: boolean;
  // For Weightlifting/Gymnastics
  reps?: number;
  load?: number;
  load_unit?: string;
  // For Cardio
  cardio_type?: 'distance' | 'calories';
  distance?: number;
  distance_unit?: string;
  calories?: number;
}

interface MovementOption {
  id: string;
  name: string;
  category: string;
}

interface WOD {
  id: string;
  title: string;
  type: 'AMRAP' | 'FOR_TIME' | 'EMOM' | 'STRENGTH';
  rounds?: number;
  time_limit?: number;
  notes?: string;
  movements: Movement[];
}

interface EditWodSheetProps {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  onSuccess: () => void;
  wod: WOD;
}

export function EditWodSheet({ open, onClose, accessToken, onSuccess, wod }: EditWodSheetProps) {
  const [type, setType] = useState<'AMRAP' | 'FOR_TIME' | 'EMOM' | 'STRENGTH'>(wod.type);
  const [title, setTitle] = useState(wod.title);
  const [rounds, setRounds] = useState(wod.rounds?.toString() || '');
  const [timeLimit, setTimeLimit] = useState(wod.time_limit?.toString() || '');
  const [notes, setNotes] = useState(wod.notes || '');
  const [movements, setMovements] = useState<Movement[]>(wod.movements.length > 0 ? wod.movements : [{ name: '' }]);
  const [isLoading, setIsLoading] = useState(false);
  const [availableMovements, setAvailableMovements] = useState<MovementOption[]>([]);
  const [openComboboxIndex, setOpenComboboxIndex] = useState<number | null>(null);
  const [showAddMovement, setShowAddMovement] = useState(false);

  useEffect(() => {
    if (open) {
      // Reset form with WOD data when opened
      setType(wod.type);
      setTitle(wod.title);
      setRounds(wod.rounds?.toString() || '');
      setTimeLimit(wod.time_limit?.toString() || '');
      setNotes(wod.notes || '');
      setMovements(wod.movements.length > 0 ? wod.movements : [{ name: '' }]);
      fetchMovements();
    }
  }, [open, wod]);

  const fetchMovements = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/movements`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setAvailableMovements(data.movements || []);
        return;
      }
      
      throw new Error('Backend unavailable');
    } catch (error) {
      console.log('Backend unavailable, using localStorage fallback');
      const storedMovements = localStorage.getItem('movements_data');
      if (storedMovements) {
        const parsedMovements = JSON.parse(storedMovements);
        setAvailableMovements(parsedMovements);
      }
    }
  };

  const handleAddMovement = () => {
    setMovements([...movements, { name: '' }]);
  };

  const handleRemoveMovement = (index: number) => {
    setMovements(movements.filter((_, i) => i !== index));
  };

  const handleMovementChange = (index: number, field: keyof Movement, value: any) => {
    const updated = [...movements];
    updated[index] = { ...updated[index], [field]: value };
    setMovements(updated);
  };

  const handleSave = async () => {
    const validMovements = movements.filter((m) => m.name.trim());
    
    if (validMovements.length === 0) {
      toast.error('Add at least one movement');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods/${wod.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            type,
            title: title || `${type} Workout`,
            rounds: rounds ? parseInt(rounds) : undefined,
            time_limit: timeLimit ? parseInt(timeLimit) : undefined,
            notes,
            movements: validMovements,
          }),
        }
      );

      if (response.ok) {
        toast.success('WOD updated');
        onSuccess();
        onClose();
      } else {
        toast.error('Failed to update WOD');
      }
    } catch (error) {
      console.error('Error updating WOD:', error);
      toast.error('An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddMovementSuccess = () => {
    setShowAddMovement(false);
    fetchMovements();
  };

  const getMovementCategory = (movementName: string) => {
    const movement = availableMovements.find(m => m.name === movementName);
    return movement?.category || 'Weightlifting';
  };

  return (
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="h-[90vh] flex flex-col p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border">
          <SheetTitle className="text-xl">Edit WOD</SheetTitle>
          <SheetDescription className="text-sm text-muted-foreground">
            Update your workout details and movements
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-auto px-6 py-6">
          <div className="flex flex-col gap-8">
            {/* WOD Type */}
            <div className="space-y-3">
              <label className="text-sm text-muted-foreground block">Workout Type</label>
              <ToggleGroup
                type="single"
                value={type}
                onValueChange={(value) => value && setType(value as any)}
                className="grid grid-cols-4 gap-2"
              >
                <ToggleGroupItem value="AMRAP" className="h-11 border-2 data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground">AMRAP</ToggleGroupItem>
                <ToggleGroupItem value="FOR_TIME" className="h-11 border-2 data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground text-xs">For Time</ToggleGroupItem>
                <ToggleGroupItem value="EMOM" className="h-11 border-2 data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground">EMOM</ToggleGroupItem>
                <ToggleGroupItem value="STRENGTH" className="h-11 border-2 data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground text-xs">Strength</ToggleGroupItem>
              </ToggleGroup>
            </div>

            {/* Title */}
            <div className="space-y-3">
              <label className="text-sm text-muted-foreground block">Title</label>
              <Input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`${type} Workout`}
                className="h-12"
              />
            </div>

            {/* Time Limit for AMRAP */}
            {type === 'AMRAP' && (
              <div className="space-y-3">
                <label className="text-sm text-muted-foreground block">Time Limit (minutes)</label>
                <Input
                  type="number"
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(e.target.value)}
                  placeholder="e.g., 20"
                  className="h-12"
                  min="1"
                />
                <p className="text-xs text-muted-foreground">
                  How many minutes for this AMRAP?
                </p>
              </div>
            )}

            {/* Rounds */}
            <div className="space-y-3">
              <label className="text-sm text-muted-foreground block">Rounds (optional)</label>
              <Input
                type="number"
                value={rounds}
                onChange={(e) => setRounds(e.target.value)}
                placeholder="e.g., 4"
                className="h-12"
                min="1"
              />
              <p className="text-xs text-muted-foreground">
                How many rounds? (e.g., "4 Rounds For Time")
              </p>
            </div>

            {/* Movements */}
            <div className="space-y-4">
              <label className="text-sm text-muted-foreground block">Movements</label>
              <div className="flex flex-col gap-4">
                {movements.map((movement, index) => (
                  <div key={index} className="bg-muted/40 border border-border rounded-2xl p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <Popover open={openComboboxIndex === index} onOpenChange={(open) => setOpenComboboxIndex(open ? index : null)}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            role="combobox"
                            aria-expanded={openComboboxIndex === index}
                            className="flex-1 justify-between h-11 bg-background"
                          >
                            <span className={cn(!movement.name && "text-muted-foreground")}>
                              {movement.name || "Select movement..."}
                            </span>
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[calc(100vw-2rem)] max-w-[300px] p-0" align="start">
                          <Command className="max-h-[300px]">
                            <CommandInput placeholder="Search movements..." />
                            <CommandList>
                              <CommandEmpty>
                                <div className="p-4 text-center">
                                  <p className="text-sm text-muted-foreground mb-3">No movement found</p>
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setOpenComboboxIndex(null);
                                      setShowAddMovement(true);
                                    }}
                                    className="h-8"
                                  >
                                    <Plus className="w-3 h-3 mr-1.5" />
                                    Create Movement
                                  </Button>
                                </div>
                              </CommandEmpty>
                              <CommandGroup>
                                {availableMovements.map((m) => (
                                  <CommandItem
                                    key={m.id}
                                    value={m.name}
                                    onSelect={(currentValue) => {
                                      handleMovementChange(index, 'name', currentValue);
                                      handleMovementChange(index, 'category', m.category);
                                      
                                      // Set default units based on category and movement name
                                      if (m.category === 'Cardio') {
                                        if (!movements[index].cardio_type) {
                                          handleMovementChange(index, 'cardio_type', 'distance');
                                        }
                                        if (!movements[index].distance_unit) {
                                          handleMovementChange(index, 'distance_unit', 'm');
                                        }
                                      } else {
                                        if (!movements[index].load_unit) {
                                          // For Box Jump, use inches for height
                                          if (m.name === 'Box Jump') {
                                            handleMovementChange(index, 'load_unit', 'in');
                                          } else {
                                            handleMovementChange(index, 'load_unit', 'lb');
                                          }
                                        }
                                      }
                                      
                                      setOpenComboboxIndex(null);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        movement.name === m.name ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                    <div className="flex flex-col flex-1">
                                      <span>{m.name}</span>
                                      <span className="text-xs text-muted-foreground">{m.category}</span>
                                    </div>
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>

                      {movements.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveMovement(index)}
                          className="h-11 w-11 p-0 shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    {movement.name && (
                      <>
                        {/* Max toggle - only show for AMRAP workouts */}
                        {type !== 'FOR_TIME' && (
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`max-${index}`}
                              checked={movement.isMax || false}
                              onCheckedChange={(checked) => handleMovementChange(index, 'isMax', checked)}
                            />
                            <label
                              htmlFor={`max-${index}`}
                              className="text-sm cursor-pointer"
                            >
                              Max {getMovementCategory(movement.name) === 'Cardio' ? 'Cal/Distance' : 'Reps'}
                            </label>
                          </div>
                        )}

                        {!movement.isMax && (
                          <>
                            {/* Weightlifting/Gymnastics fields */}
                            {(getMovementCategory(movement.name) === 'Weightlifting' || 
                              getMovementCategory(movement.name) === 'Gymnastics') && (
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="text-xs text-muted-foreground block mb-1.5">Reps</label>
                                  <Input
                                    type="number"
                                    value={movement.reps || ''}
                                    onChange={(e) => handleMovementChange(index, 'reps', e.target.value ? parseInt(e.target.value) : undefined)}
                                    placeholder="12"
                                    className="h-10"
                                    min="1"
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <div className="flex-1">
                                    <label className="text-xs text-muted-foreground block mb-1.5">{movement.name === 'Box Jump' ? 'Height' : 'Load'}</label>
                                    <Input
                                      type="number"
                                      value={movement.load || ''}
                                      onChange={(e) => handleMovementChange(index, 'load', e.target.value ? parseInt(e.target.value) : undefined)}
                                      placeholder={movement.name === 'Box Jump' ? '24' : '95'}
                                      className="h-10"
                                      min="0"
                                    />
                                  </div>
                                  <div className="w-20">
                                    <label className="text-xs text-muted-foreground block mb-1.5">Unit</label>
                                    <Select
                                      value={movement.load_unit || (movement.name === 'Box Jump' ? 'in' : 'lb')}
                                      onValueChange={(value) => handleMovementChange(index, 'load_unit', value)}
                                    >
                                      <SelectTrigger className="h-10">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {movement.name === 'Box Jump' ? (
                                          <SelectItem value="in">in</SelectItem>
                                        ) : (
                                          <>
                                            <SelectItem value="lb">lb</SelectItem>
                                            <SelectItem value="kg">kg</SelectItem>
                                          </>
                                        )}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Cardio fields */}
                            {getMovementCategory(movement.name) === 'Cardio' && (
                              <div className="space-y-3">
                                <ToggleGroup
                                  type="single"
                                  value={movement.cardio_type || 'distance'}
                                  onValueChange={(value) => {
                                    if (value) {
                                      handleMovementChange(index, 'cardio_type', value);
                                      // Clear the other metric when switching
                                      if (value === 'distance') {
                                        handleMovementChange(index, 'calories', undefined);
                                      } else {
                                        handleMovementChange(index, 'distance', undefined);
                                      }
                                    }
                                  }}
                                  className="grid grid-cols-2 gap-2"
                                >
                                  <ToggleGroupItem value="distance" className="h-9 border-2 data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground">
                                    Distance
                                  </ToggleGroupItem>
                                  <ToggleGroupItem value="calories" className="h-9 border-2 data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground">
                                    Calories
                                  </ToggleGroupItem>
                                </ToggleGroup>
                                
                                {movement.cardio_type === 'distance' ? (
                                  <div className="flex gap-2">
                                    <div className="flex-1">
                                      <label className="text-xs text-muted-foreground block mb-1.5">Distance</label>
                                      <Input
                                        type="number"
                                        value={movement.distance || ''}
                                        onChange={(e) => handleMovementChange(index, 'distance', e.target.value ? parseInt(e.target.value) : undefined)}
                                        placeholder="400"
                                        className="h-10"
                                        min="0"
                                      />
                                    </div>
                                    <div className="w-20">
                                      <label className="text-xs text-muted-foreground block mb-1.5">Unit</label>
                                      <Select
                                        value={movement.distance_unit || 'm'}
                                        onValueChange={(value) => handleMovementChange(index, 'distance_unit', value)}
                                      >
                                        <SelectTrigger className="h-10">
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="m">m</SelectItem>
                                          <SelectItem value="mi">mi</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <label className="text-xs text-muted-foreground block mb-1.5">Calories</label>
                                    <Input
                                      type="number"
                                      value={movement.calories || ''}
                                      onChange={(e) => handleMovementChange(index, 'calories', e.target.value ? parseInt(e.target.value) : undefined)}
                                      placeholder="15"
                                      className="h-10"
                                      min="0"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>
                ))}

                <Button
                  variant="outline"
                  onClick={handleAddMovement}
                  className="h-11 border-dashed"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Movement
                </Button>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-3">
              <label className="text-sm text-muted-foreground block">Notes (optional)</label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any additional notes..."
                rows={4}
                className="resize-none"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-border px-6 py-4 bg-background">
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={onClose}
              className="flex-1 h-12"
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              className="flex-1 h-12"
              disabled={isLoading}
            >
              {isLoading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </SheetContent>

      {/* Add Movement Sheet */}
      <AddMovementSheet
        open={showAddMovement}
        onClose={() => setShowAddMovement(false)}
        accessToken={accessToken}
        onSuccess={handleAddMovementSuccess}
      />
    </Sheet>
  );
}
