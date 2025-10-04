import { useState } from 'react';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';

interface ProfileSetupProps {
  accessToken: string;
  onComplete: () => void;
}

export function ProfileSetup({ accessToken, onComplete }: ProfileSetupProps) {
  const [displayName, setDisplayName] = useState('');
  const [units, setUnits] = useState<'kg' | 'lb'>('lb');
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    if (!displayName.trim()) {
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/profile`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ display_name: displayName, units }),
        }
      );

      if (response.ok) {
        onComplete();
        return;
      }
      
      throw new Error('Backend unavailable');
    } catch (error) {
      console.log('Backend unavailable, using localStorage fallback for profile');
      
      // Fallback: Store profile in localStorage
      const profileData = {
        display_name: displayName,
        units: units,
        created_at: new Date().toISOString()
      };
      
      localStorage.setItem('user_profile', JSON.stringify(profileData));
      console.log('Profile saved to localStorage:', profileData);
      
      // Continue to the app
      onComplete();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm flex flex-col gap-8">
        <div className="text-center">
          <h1 className="text-2xl font-semibold mb-2">Complete your profile</h1>
          <p className="text-sm text-muted-foreground">
            Let's personalize your experience
          </p>
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Display Name</label>
            <Input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Enter your name"
              disabled={isLoading}
            />
          </div>

          <div className="flex flex-col gap-3">
            <label className="text-sm font-medium">Preferred Units</label>
            <ToggleGroup
              type="single"
              value={units}
              onValueChange={(value) => value && setUnits(value as 'kg' | 'lb')}
              className="justify-start"
            >
              <ToggleGroupItem value="kg" className="flex-1">
                Kilograms (kg)
              </ToggleGroupItem>
              <ToggleGroupItem value="lb" className="flex-1">
                Pounds (lb)
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <Button
            onClick={handleSave}
            disabled={isLoading || !displayName.trim()}
            className="w-full"
          >
            {isLoading ? 'Saving...' : 'Save & Continue'}
          </Button>
        </div>
      </div>
    </div>
  );
}
