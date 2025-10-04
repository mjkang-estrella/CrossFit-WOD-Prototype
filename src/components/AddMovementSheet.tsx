import { useState } from 'react';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from './ui/sheet';
import { toast } from 'sonner@2.0.3';

interface AddMovementSheetProps {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  onSuccess: () => void;
}

const categories = ['Gymnastics', 'Weightlifting', 'Cardio', 'Other'];
const equipmentOptions = ['Bodyweight', 'Barbell', 'Dumbbell', 'Kettlebell', 'Bar', 'Box', 'Rower', 'Medicine Ball', 'None', 'Other'];

export function AddMovementSheet({ open, onClose, accessToken, onSuccess }: AddMovementSheetProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Gymnastics');
  const [equipment, setEquipment] = useState('Bodyweight');
  const [description, setDescription] = useState('');
  const [tips, setTips] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Movement name is required');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/movements`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            name: name.trim(),
            category,
            equipment,
            description: description.trim(),
            tips: tips.trim(),
          }),
        }
      );

      if (response.ok) {
        toast.success('Movement added');
        onSuccess();
        handleReset();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Failed to add movement');
      }
    } catch (error) {
      console.error('Error adding movement:', error);
      toast.error('An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setName('');
    setCategory('Gymnastics');
    setEquipment('Bodyweight');
    setDescription('');
    setTips('');
  };

  return (
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="h-[90vh] flex flex-col">
        <SheetHeader>
          <SheetTitle>Add Custom Movement</SheetTitle>
          <SheetDescription>
            Create a new movement for your library
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-auto py-4">
          <div className="flex flex-col gap-6">
            {/* Name */}
            <div>
              <label className="text-sm font-medium mb-2 block">Movement Name</label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Handstand Push-up"
              />
            </div>

            {/* Category */}
            <div>
              <label className="text-sm font-medium mb-2 block">Category</label>
              <div className="grid grid-cols-2 gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`px-4 py-2.5 rounded-xl transition-colors ${
                      category === cat
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Equipment */}
            <div>
              <label className="text-sm font-medium mb-2 block">Equipment</label>
              <select
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-input-background border border-border"
              >
                {equipmentOptions.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>

            {/* Description */}
            <div>
              <label className="text-sm font-medium mb-2 block">Description (optional)</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the movement..."
                rows={3}
              />
            </div>

            {/* Tips */}
            <div>
              <label className="text-sm font-medium mb-2 block">Tips (optional)</label>
              <Textarea
                value={tips}
                onChange={(e) => setTips(e.target.value)}
                placeholder="Any tips or cues for performing this movement..."
                rows={3}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-4 flex gap-3">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1"
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            className="flex-1"
            disabled={isLoading}
          >
            {isLoading ? 'Saving...' : 'Add Movement'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
