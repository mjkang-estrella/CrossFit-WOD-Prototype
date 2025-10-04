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
import { Plus, X, Check, ChevronsUpDown, Sparkles } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { cn } from './ui/utils';
import { AddMovementSheet } from './AddMovementSheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';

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

interface AddWodSheetProps {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  onSuccess: () => void;
}

export function AddWodSheet({ open, onClose, accessToken, onSuccess }: AddWodSheetProps) {
  const [type, setType] = useState<'AMRAP' | 'FOR_TIME' | 'EMOM' | 'STRENGTH'>('AMRAP');
  const [title, setTitle] = useState('');
  const [rounds, setRounds] = useState('');
  const [timeLimit, setTimeLimit] = useState('');
  const [notes, setNotes] = useState('');
  const [movements, setMovements] = useState<Movement[]>([{ name: '' }]);
  const [isLoading, setIsLoading] = useState(false);
  const [availableMovements, setAvailableMovements] = useState<MovementOption[]>([]);
  const [openComboboxIndex, setOpenComboboxIndex] = useState<number | null>(null);
  const [showAddMovement, setShowAddMovement] = useState(false);
  const [showAiDialog, setShowAiDialog] = useState(false);
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    if (open) {
      fetchMovements();
    }
  }, [open]);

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
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods`,
        {
          method: 'POST',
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
        toast.success('WOD saved');
        onSuccess();
        handleReset();
      } else {
        toast.error('Failed to save WOD');
      }
    } catch (error) {
      console.error('Error saving WOD:', error);
      toast.error('An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setType('AMRAP');
    setTitle('');
    setRounds('');
    setTimeLimit('');
    setNotes('');
    setMovements([{ name: '' }]);
    setOpenComboboxIndex(null);
  };

  const handleAddMovementSuccess = () => {
    setShowAddMovement(false);
    fetchMovements();
  };

  const handleAiParse = async () => {
    if (!aiText.trim()) {
      toast.error('Please enter a workout description');
      return;
    }

    setAiLoading(true);

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/ai/parse-wod`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ text: aiText }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        const parsedWod = data.wod;

        // Populate the form with parsed data
        if (parsedWod.type) setType(parsedWod.type);
        if (parsedWod.title) setTitle(parsedWod.title);
        if (parsedWod.rounds) setRounds(parsedWod.rounds.toString());
        if (parsedWod.time_limit) setTimeLimit(parsedWod.time_limit.toString());
        if (parsedWod.notes) setNotes(parsedWod.notes);
        if (parsedWod.movements && parsedWod.movements.length > 0) {
          setMovements(parsedWod.movements);
        }

        setShowAiDialog(false);
        setAiText('');
        toast.success('Workout parsed successfully!');
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Failed to parse workout');
      }
    } catch (error) {
      console.error('Error parsing WOD with AI:', error);
      toast.error('An error occurred while parsing');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="h-[90vh] flex flex-col p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle className="text-xl">Add WOD</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                Create a new workout with movements and details
              </SheetDescription>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setShowAiDialog(true)}
              className="h-10 w-10 rounded-full border-primary/20 hover:bg-primary/10 hover:border-primary"
            >
              <Sparkles className="w-5 h-5 text-primary" />
            </Button>
          </div>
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
              <label className="text-sm text-muted-foreground block">Title (optional)</label>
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
                            <CommandList className="max-h-[240px]">
                              <CommandEmpty>No movement found.</CommandEmpty>
                              <CommandGroup>
                                {availableMovements.map((mov) => (
                                  <CommandItem
                                    key={mov.id}
                                    value={mov.name}
                                    onSelect={(currentValue) => {
                                      const updated = [...movements];
                                      const newMovement: Movement = { 
                                        ...updated[index], 
                                        name: mov.name, 
                                        category: mov.category 
                                      };
                                      
                                      // Set default units based on category and movement name
                                      if (mov.category === 'Cardio') {
                                        newMovement.cardio_type = newMovement.cardio_type || 'distance';
                                        newMovement.distance_unit = newMovement.distance_unit || 'm';
                                      } else {
                                        // For Box Jump, use inches for height
                                        if (mov.name === 'Box Jump') {
                                          newMovement.load_unit = newMovement.load_unit || 'in';
                                        } else {
                                          newMovement.load_unit = newMovement.load_unit || 'lb';
                                        }
                                      }
                                      
                                      updated[index] = newMovement;
                                      setMovements(updated);
                                      setOpenComboboxIndex(null);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        movement.name === mov.name ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                    <div className="flex flex-col">
                                      <span>{mov.name}</span>
                                      <span className="text-xs text-muted-foreground">{mov.category}</span>
                                    </div>
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                              <div className="border-t p-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setOpenComboboxIndex(null);
                                    setShowAddMovement(true);
                                  }}
                                  className="w-full justify-start"
                                >
                                  <Plus className="w-4 h-4 mr-2" />
                                  New Movement
                                </Button>
                              </div>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      {movements.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveMovement(index)}
                          className="h-11 w-11 rounded-lg hover:bg-destructive/10 hover:text-destructive"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    {/* Max toggle - only show for AMRAP workouts */}
                    {movement.name && type !== 'FOR_TIME' && (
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
                          Max {movement.category === 'Cardio' ? 'Cal/Distance' : 'Reps'}
                        </label>
                      </div>
                    )}

                    {!movement.isMax && movement.category === 'Cardio' ? (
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
                          <ToggleGroupItem value="distance" className="h-10 border-2 data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground">
                            Distance
                          </ToggleGroupItem>
                          <ToggleGroupItem value="calories" className="h-10 border-2 data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground">
                            Calories
                          </ToggleGroupItem>
                        </ToggleGroup>
                        
                        {movement.cardio_type === 'distance' ? (
                          <div className="grid grid-cols-2 gap-3">
                            <Input
                              type="number"
                              value={movement.distance || ''}
                              onChange={(e) => handleMovementChange(index, 'distance', e.target.value ? parseFloat(e.target.value) : undefined)}
                              placeholder="Distance"
                              className="h-11"
                            />
                            <Select
                              value={movement.distance_unit || 'm'}
                              onValueChange={(value) => handleMovementChange(index, 'distance_unit', value)}
                            >
                              <SelectTrigger className="h-11">
                                <SelectValue placeholder="Unit" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="m">m</SelectItem>
                                <SelectItem value="mi">mi</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        ) : (
                          <Input
                            type="number"
                            value={movement.calories || ''}
                            onChange={(e) => handleMovementChange(index, 'calories', e.target.value ? parseInt(e.target.value) : undefined)}
                            placeholder="Calories"
                            className="h-11"
                          />
                        )}
                      </div>
                    ) : !movement.isMax ? (
                      <div className="grid grid-cols-3 gap-3">
                        <Input
                          type="number"
                          value={movement.reps || ''}
                          onChange={(e) => handleMovementChange(index, 'reps', e.target.value ? parseInt(e.target.value) : undefined)}
                          placeholder="Reps"
                          className="h-11"
                        />
                        <Input
                          type="number"
                          value={movement.load || ''}
                          onChange={(e) => handleMovementChange(index, 'load', e.target.value ? parseFloat(e.target.value) : undefined)}
                          placeholder={movement.name === 'Box Jump' ? 'Height' : 'Load'}
                          className="h-11"
                        />
                        <Select
                          value={movement.load_unit || (movement.name === 'Box Jump' ? 'in' : 'lb')}
                          onValueChange={(value) => handleMovementChange(index, 'load_unit', value)}
                        >
                          <SelectTrigger className="h-11">
                            <SelectValue placeholder="Unit" />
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
                    ) : null}
                  </div>
                ))}

                <Button
                  variant="outline"
                  onClick={handleAddMovement}
                  className="w-full h-12 border-2 border-dashed hover:border-primary hover:bg-primary/5 hover:text-primary"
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
              {isLoading ? 'Saving...' : 'Save WOD'}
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

      {/* AI Parse Dialog */}
      <Dialog open={showAiDialog} onOpenChange={setShowAiDialog}>
        <DialogContent className="max-w-[90vw] w-full">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              AI Workout Parser
            </DialogTitle>
            <DialogDescription>
              Paste or type your workout description and we'll parse it for you
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground">Workout Description</label>
              <Textarea
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
                placeholder="Example:&#10;&#10;20 min AMRAP&#10;10 Deadlifts (225 lb)&#10;15 Box Jumps (24 in)&#10;20 Double Unders&#10;15 Cal Row"
                rows={10}
                className="resize-none font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Include workout type, movements with reps/weight, and any time limits
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowAiDialog(false);
                  setAiText('');
                }}
                className="flex-1"
                disabled={aiLoading}
              >
                Cancel
              </Button>
              <Button
                onClick={handleAiParse}
                className="flex-1"
                disabled={aiLoading}
              >
                {aiLoading ? (
                  <>
                    <Sparkles className="w-4 h-4 mr-2 animate-pulse" />
                    Parsing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Parse Workout
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}
