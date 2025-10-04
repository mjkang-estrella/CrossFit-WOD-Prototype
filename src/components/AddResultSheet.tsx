import { useState } from 'react';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from './ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Calendar } from './ui/calendar';
import { Calendar as CalendarIcon } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { cn } from './ui/utils';

interface WOD {
  id: string;
  type: 'AMRAP' | 'FOR_TIME' | 'EMOM' | 'STRENGTH';
}

interface AddResultSheetProps {
  open: boolean;
  onClose: () => void;
  wod: WOD;
  accessToken: string;
  onSuccess: () => void;
}

export function AddResultSheet({ open, onClose, wod, accessToken, onSuccess }: AddResultSheetProps) {
  // Date and Duration
  const [date, setDate] = useState<Date>(new Date());
  const [durationMinutes, setDurationMinutes] = useState('');
  
  // Team fields
  const [isTeam, setIsTeam] = useState(false);
  const [teamSize, setTeamSize] = useState('');
  
  // AMRAP fields
  const [rounds, setRounds] = useState('');
  const [extraReps, setExtraReps] = useState('');
  
  // For Time fields
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('');
  const [rx, setRx] = useState(false);
  
  // EMOM fields
  const [completedMins, setCompletedMins] = useState('');
  const [missedMins, setMissedMins] = useState('');
  
  // Strength fields
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    // Validate team size if team mode is enabled
    if (isTeam && !teamSize) {
      toast.error('Enter team size');
      return;
    }
    if (isTeam && parseInt(teamSize) < 2) {
      toast.error('Team size must be at least 2');
      return;
    }

    let resultData: any = {};

    if (wod.type === 'AMRAP') {
      if (!rounds) {
        toast.error('Enter the number of rounds');
        return;
      }
      const teamPrefix = isTeam ? `Team of ${teamSize} - ` : '';
      resultData = {
        rounds: parseInt(rounds),
        extra_reps: extraReps ? parseInt(extraReps) : 0,
        result_text: `${teamPrefix}${rounds}${extraReps ? `+${extraReps}` : ''} rounds`,
      };
    } else if (wod.type === 'FOR_TIME') {
      if (!minutes && !seconds) {
        toast.error('Enter your time');
        return;
      }
      const totalSeconds = (parseInt(minutes) || 0) * 60 + (parseInt(seconds) || 0);
      const mins = Math.floor(totalSeconds / 60);
      const secs = totalSeconds % 60;
      const teamPrefix = isTeam ? `Team of ${teamSize} - ` : '';
      resultData = {
        time_seconds: totalSeconds,
        rx,
        result_text: `${teamPrefix}${mins}:${secs.toString().padStart(2, '0')}${rx ? ' RX' : ''}`,
      };
    } else if (wod.type === 'EMOM') {
      if (!completedMins) {
        toast.error('Enter completed minutes');
        return;
      }
      const teamPrefix = isTeam ? `Team of ${teamSize} - ` : '';
      resultData = {
        rounds: parseInt(completedMins),
        extra_reps: missedMins ? parseInt(missedMins) : 0,
        result_text: `${teamPrefix}${completedMins} mins${missedMins ? `, ${missedMins} missed` : ''}`,
      };
    } else if (wod.type === 'STRENGTH') {
      if (!weight || !reps) {
        toast.error('Enter weight and reps');
        return;
      }
      const oneRM = Math.round(parseFloat(weight) * (1 + parseFloat(reps) / 30));
      const teamPrefix = isTeam ? `Team of ${teamSize} - ` : '';
      resultData = {
        result_text: `${teamPrefix}${weight}kg × ${reps} (est 1RM: ${oneRM}kg)`,
      };
    }

    setIsLoading(true);

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods/${wod.id}/results`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            ...resultData,
            date: date.toISOString(),
            duration_minutes: durationMinutes ? parseInt(durationMinutes) : undefined,
            is_team: isTeam,
            team_size: isTeam && teamSize ? parseInt(teamSize) : undefined,
          }),
        }
      );

      if (response.ok) {
        toast.success('Result saved');
        onSuccess();
        handleReset();
      } else {
        toast.error('Failed to save result');
      }
    } catch (error) {
      console.error('Error saving result:', error);
      toast.error('An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setDate(new Date());
    setDurationMinutes('');
    setIsTeam(false);
    setTeamSize('');
    setRounds('');
    setExtraReps('');
    setMinutes('');
    setSeconds('');
    setRx(false);
    setCompletedMins('');
    setMissedMins('');
    setWeight('');
    setReps('');
  };

  const formatDate = (date: Date) => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined 
      });
    }
  };

  return (
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="h-[85vh] flex flex-col p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border">
          <SheetTitle className="text-xl">Log Result</SheetTitle>
          <SheetDescription className="text-sm text-muted-foreground">
            Record your performance for this workout
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-auto px-6 py-6">
          <div className="flex flex-col gap-6">
            {/* Date */}
            <div className="space-y-3">
              <label className="text-sm text-muted-foreground block">Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left h-12",
                      !date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? formatDate(date) : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(newDate) => newDate && setDate(newDate)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Team Workout */}
            <div className="flex items-center justify-between bg-muted/40 border border-border rounded-2xl p-4">
              <label className="text-sm">Team Workout</label>
              <Switch checked={isTeam} onCheckedChange={setIsTeam} />
            </div>

            {isTeam && (
              <div className="space-y-3">
                <label className="text-sm text-muted-foreground block">
                  Team Size
                </label>
                <Input
                  type="number"
                  value={teamSize}
                  onChange={(e) => setTeamSize(e.target.value)}
                  placeholder="2"
                  min="2"
                  className="h-12"
                />
              </div>
            )}

            {/* Duration */}
            {(wod.type === 'AMRAP' || wod.type === 'EMOM') && (
              <div className="space-y-3">
                <label className="text-sm text-muted-foreground block">
                  Duration (minutes)
                </label>
                <Input
                  type="number"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  placeholder="12"
                  className="h-12"
                />
              </div>
            )}
            {wod.type === 'AMRAP' && (
              <>
                <div className="space-y-3">
                  <label className="text-sm text-muted-foreground block">
                    Completed Rounds
                  </label>
                  <Input
                    type="number"
                    value={rounds}
                    onChange={(e) => setRounds(e.target.value)}
                    placeholder="0"
                    className="h-12"
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-sm text-muted-foreground block">
                    Extra Reps (optional)
                  </label>
                  <Input
                    type="number"
                    value={extraReps}
                    onChange={(e) => setExtraReps(e.target.value)}
                    placeholder="0"
                    className="h-12"
                  />
                </div>
              </>
            )}

            {wod.type === 'FOR_TIME' && (
              <>
                <div className="space-y-3">
                  <label className="text-sm text-muted-foreground block">Completion Time</label>
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      type="number"
                      value={minutes}
                      onChange={(e) => setMinutes(e.target.value)}
                      placeholder="Minutes"
                      className="h-12"
                    />
                    <Input
                      type="number"
                      value={seconds}
                      onChange={(e) => setSeconds(e.target.value)}
                      placeholder="Seconds"
                      max="59"
                      className="h-12"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between bg-muted/40 border border-border rounded-2xl p-4">
                  <label className="text-sm">RX (as prescribed)</label>
                  <Switch checked={rx} onCheckedChange={setRx} />
                </div>
              </>
            )}

            {wod.type === 'EMOM' && (
              <>
                <div className="space-y-3">
                  <label className="text-sm text-muted-foreground block">
                    Completed Minutes
                  </label>
                  <Input
                    type="number"
                    value={completedMins}
                    onChange={(e) => setCompletedMins(e.target.value)}
                    placeholder="0"
                    className="h-12"
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-sm text-muted-foreground block">
                    Missed Minutes (optional)
                  </label>
                  <Input
                    type="number"
                    value={missedMins}
                    onChange={(e) => setMissedMins(e.target.value)}
                    placeholder="0"
                    className="h-12"
                  />
                </div>
              </>
            )}

            {wod.type === 'STRENGTH' && (
              <>
                <div className="space-y-3">
                  <label className="text-sm text-muted-foreground block">Weight (kg)</label>
                  <Input
                    type="number"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="0"
                    step="0.5"
                    className="h-12"
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-sm text-muted-foreground block">Reps</label>
                  <Input
                    type="number"
                    value={reps}
                    onChange={(e) => setReps(e.target.value)}
                    placeholder="0"
                    className="h-12"
                  />
                </div>
                {weight && reps && (
                  <div className="bg-primary/10 border border-primary/20 text-primary p-4 rounded-2xl">
                    <span className="text-sm">Estimated 1RM: </span>
                    <span className="text-lg">{Math.round(parseFloat(weight) * (1 + parseFloat(reps) / 30))} kg</span>
                  </div>
                )}
              </>
            )}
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
              {isLoading ? 'Saving...' : 'Log Result'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
