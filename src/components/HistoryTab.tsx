import { useState, useEffect } from 'react';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Skeleton } from './ui/skeleton';
import { Plus, Calendar, Clock, Dumbbell, User } from 'lucide-react';
import { format } from 'date-fns';

interface WOD {
  id: string;
  title: string;
  type: 'AMRAP' | 'FOR_TIME' | 'EMOM' | 'STRENGTH';
  rounds?: number;
  notes?: string;
  movements: Array<{
    name: string;
    reps?: number;
    load?: number;
    load_unit?: string;
  }>;
  latest_result?: {
    date?: string;
    duration_minutes?: number;
    result_text: string;
    rounds?: number;
    extra_reps?: number;
    time_seconds?: number;
    rx?: boolean;
  };
}

interface HistoryTabProps {
  accessToken: string;
  onAddWod: () => void;
  onViewWod: (wod: WOD) => void;
  onProfileClick: () => void;
}

export function HistoryTab({ accessToken, onAddWod, onViewWod, onProfileClick }: HistoryTabProps) {
  const [wods, setWods] = useState<WOD[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchWods();
  }, []);

  const fetchWods = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();
      if (data.wods) {
        // Sort WODs by latest result date (most recent first), or creation date if no results
        const sortedWods = [...data.wods].sort((a, b) => {
          // Use latest result date if available, otherwise use creation date
          const dateA = a.latest_result?.date 
            ? new Date(a.latest_result.date).getTime() 
            : new Date(a.created_at || 0).getTime();
          const dateB = b.latest_result?.date 
            ? new Date(b.latest_result.date).getTime() 
            : new Date(b.created_at || 0).getTime();
          return dateB - dateA; // Descending order (newest first)
        });
        setWods(sortedWods);
      }
    } catch (error) {
      console.error('Error fetching WODs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getTypeBadgeVariant = (type: WOD['type']) => {
    return 'default';
  };

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr), 'MMM d, yyyy');
    } catch {
      return dateStr;
    }
  };

  const formatResult = (wod: WOD) => {
    if (!wod.latest_result) return null;
    
    const { result_text, rounds, extra_reps, time_seconds, rx } = wod.latest_result;
    
    if (result_text) return result_text;
    
    if (wod.type === 'AMRAP' && rounds !== undefined) {
      return `${rounds}${extra_reps ? `+${extra_reps}` : ''} rounds`;
    }
    
    if (wod.type === 'FOR_TIME' && time_seconds) {
      const mins = Math.floor(time_seconds / 60);
      const secs = time_seconds % 60;
      return `${mins}:${secs.toString().padStart(2, '0')}${rx ? ' RX' : ''}`;
    }
    
    return null;
  };

  if (isLoading) {
    return (
      <div className="h-full flex flex-col">
        <div className="px-4 py-3 border-b border-border bg-card flex-shrink-0">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">History</h1>
            <Button variant="ghost" size="sm" onClick={onProfileClick}>
              <User className="w-5 h-5" />
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-auto p-4">
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-card rounded-2xl border border-border p-4">
                <Skeleton className="h-5 w-32 mb-3" />
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (wods.length === 0) {
    return (
      <div className="h-full flex flex-col">
        <div className="px-4 py-3 border-b border-border bg-card flex-shrink-0">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">History</h1>
            <Button variant="ghost" size="sm" onClick={onProfileClick}>
              <User className="w-5 h-5" />
            </Button>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center max-w-xs">
            <div className="w-20 h-20 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
              <Dumbbell className="w-10 h-10 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No workouts yet</h3>
            <p className="text-sm text-muted-foreground mb-6">
              Add your first WOD to get started tracking your progress.
            </p>
            <Button onClick={onAddWod}>
              <Plus className="w-4 h-4 mr-2" />
              Add WOD
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col relative">
      <div className="px-4 py-3 border-b border-border bg-card flex-shrink-0">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">History</h1>
          <Button variant="ghost" size="sm" onClick={onProfileClick}>
            <User className="w-5 h-5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 pb-24">
        <div className="flex flex-col gap-3">
          {wods.map((wod) => (
            <button
              key={wod.id}
              onClick={() => onViewWod(wod)}
              className="bg-card rounded-2xl border border-border p-4 text-left hover:border-primary/50 transition-colors shadow-sm"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={getTypeBadgeVariant(wod.type)} className="bg-primary text-primary-foreground">
                      {wod.type.replace('_', ' ')}
                    </Badge>
                    {wod.latest_result?.duration_minutes && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {wod.latest_result.duration_minutes}min
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold mb-1">
                    {wod.rounds ? `${wod.rounds} Rounds - ` : ''}{wod.title || `${wod.type} Workout`}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {wod.latest_result?.date ? formatDate(wod.latest_result.date) : 'Not logged yet'}
                  </p>
                </div>
              </div>

              {wod.movements && wod.movements.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-3">
                  {wod.movements.slice(0, 3).map((movement, idx) => (
                    <span
                      key={idx}
                      className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded-lg"
                    >
                      {movement.reps && `${movement.reps} `}
                      {movement.name}
                      {movement.load && ` (${movement.load}${movement.load_unit})`}
                    </span>
                  ))}
                  {wod.movements.length > 3 && (
                    <span className="text-xs text-muted-foreground px-2 py-1">
                      +{wod.movements.length - 3} more
                    </span>
                  )}
                </div>
              )}

              {wod.latest_result && (
                <div className="bg-primary/10 text-primary px-3 py-2 rounded-lg text-sm font-medium">
                  {formatResult(wod)}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="absolute bottom-4 right-4">
        <Button
          onClick={onAddWod}
          size="lg"
          className="rounded-full w-14 h-14 shadow-lg"
        >
          <Plus className="w-6 h-6" />
        </Button>
      </div>
    </div>
  );
}
