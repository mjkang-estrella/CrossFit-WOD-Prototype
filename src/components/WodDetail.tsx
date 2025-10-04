import { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card } from './ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from './ui/alert-dialog';
import { ArrowLeft, Calendar, Clock, Plus, Trash2, Edit, TrendingUp, TrendingDown } from 'lucide-react';
import { format } from 'date-fns';
import { projectId } from '../utils/supabase/info';
import { toast } from 'sonner@2.0.3';

interface WOD {
  id: string;
  title: string;
  type: 'AMRAP' | 'FOR_TIME' | 'EMOM' | 'STRENGTH';
  rounds?: number;
  time_limit?: number;
  notes?: string;
  movements: Array<{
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

interface Result {
  id: string;
  wod_id: string;
  user_id: string;
  date: string;
  result_text?: string;
  rounds?: number;
  extra_reps?: number;
  time_seconds?: number;
  rx?: boolean;
  notes?: string;
  team_size?: number;
}

interface WodDetailProps {
  wod: WOD;
  onBack: () => void;
  onAddResult: () => void;
  onMovementClick: (movementName: string) => void;
  onDelete: () => void;
  onEdit: () => void;
  accessToken: string;
}

export function WodDetail({ wod, onBack, onAddResult, onMovementClick, onDelete, onEdit, accessToken }: WodDetailProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [allResults, setAllResults] = useState<Result[]>([]);
  const [loadingResults, setLoadingResults] = useState(true);

  useEffect(() => {
    fetchAllResults();
  }, [wod.id, wod]);

  const fetchAllResults = async () => {
    setLoadingResults(true);
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods/${wod.id}/results`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setAllResults(data.results || []);
      }
    } catch (error) {
      console.error('Error fetching results:', error);
    } finally {
      setLoadingResults(false);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr), 'MMM d, yyyy');
    } catch {
      return dateStr;
    }
  };

  const formatDateLong = (dateStr: string) => {
    try {
      return format(new Date(dateStr), 'EEEE, MMMM d, yyyy');
    } catch {
      return dateStr;
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods/${wod.id}`,
        {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        toast.success('WOD deleted');
        onDelete();
      } else {
        const error = await response.json();
        console.error('Error deleting WOD:', error);
        toast.error('Failed to delete WOD');
      }
    } catch (error) {
      console.error('Error deleting WOD:', error);
      toast.error('An error occurred while deleting');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatResult = (result: Result) => {
    const { result_text, rounds, extra_reps, time_seconds, rx } = result;
    
    if (result_text) return result_text;
    
    if (wod.type === 'AMRAP' && rounds !== undefined) {
      return `${rounds} rounds${extra_reps ? ` + ${extra_reps}` : ''}`;
    }
    
    if (wod.type === 'FOR_TIME' && time_seconds) {
      const mins = Math.floor(time_seconds / 60);
      const secs = time_seconds % 60;
      return `${mins}:${secs.toString().padStart(2, '0')}${rx ? ' (RX)' : ''}`;
    }
    
    return 'Completed';
  };

  const calculateImprovement = (current: Result, previous: Result) => {
    if (wod.type === 'FOR_TIME' && current.time_seconds && previous.time_seconds) {
      const improvement = ((previous.time_seconds - current.time_seconds) / previous.time_seconds) * 100;
      return Math.round(improvement);
    } else if (wod.type === 'AMRAP' && current.rounds !== undefined && previous.rounds !== undefined) {
      const currentScore = current.rounds + (current.extra_reps || 0) / 100;
      const previousScore = previous.rounds + (previous.extra_reps || 0) / 100;
      const improvement = ((currentScore - previousScore) / previousScore) * 100;
      return Math.round(improvement);
    }
    return null;
  };

  const bestResult = allResults.length > 0 ? (() => {
    if (wod.type === 'FOR_TIME') {
      return allResults.reduce((best, current) => 
        (current.time_seconds && (!best.time_seconds || current.time_seconds < best.time_seconds)) ? current : best
      );
    } else if (wod.type === 'AMRAP') {
      return allResults.reduce((best, current) => {
        const currentScore = (current.rounds || 0) + (current.extra_reps || 0) / 100;
        const bestScore = (best.rounds || 0) + (best.extra_reps || 0) / 100;
        return currentScore > bestScore ? current : best;
      });
    }
    return allResults[0];
  })() : null;

  return (
    <div className="fixed inset-0 bg-background flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border bg-card flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <h1 className="text-xl font-semibold">WOD Detail</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onEdit}>
              <Edit className="w-4 h-4" />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" disabled={isDeleting}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete WOD?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete "{wod.title}" and all associated results. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {isDeleting ? 'Deleting...' : 'Delete'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        <div className="flex flex-col gap-6">
          {/* Header Section */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge className="bg-primary text-primary-foreground">
                {wod.type.replace('_', ' ')}
              </Badge>
            </div>
            <h2 className="text-2xl font-semibold mb-2">
              {wod.time_limit ? `${wod.time_limit} min - ` : ''}
              {wod.rounds ? `${wod.rounds} Rounds - ` : ''}{wod.title}
            </h2>
          </div>

          {/* Movements Section */}
          {wod.movements && wod.movements.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                Movements
              </h3>
              <div className="bg-card border border-border rounded-2xl p-4 space-y-2">
                {wod.movements.map((movement, index) => {
                  return (
                    <button
                      key={index}
                      onClick={() => onMovementClick(movement.name)}
                      className="w-full text-left hover:text-primary transition-colors group"
                    >
                      <p>
                        {movement.isMax ? (
                          <>
                            <span className="font-medium">Max </span>
                            <span className="text-muted-foreground group-hover:text-primary/80">{movement.name}</span>
                            {movement.load && (
                              <span className="text-muted-foreground group-hover:text-primary/80">
                                {' '}({movement.load}{movement.load_unit || 'lb'})
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="font-medium">{movement.reps || ''}{movement.reps ? ' ' : ''}</span>
                            <span className="text-muted-foreground group-hover:text-primary/80">{movement.name}</span>
                            {(movement.load || movement.distance || movement.calories) && (
                              <span className="text-muted-foreground group-hover:text-primary/80">
                                {' '}(
                                {movement.category === 'Cardio' ? (
                                  <>
                                    {movement.cardio_type === 'calories' || movement.calories ? (
                                      `${movement.calories} cal`
                                    ) : (
                                      movement.distance && `${movement.distance}${movement.distance_unit || 'm'}`
                                    )}
                                  </>
                                ) : (
                                  movement.load && `${movement.load}${movement.load_unit || 'lb'}`
                                )}
                                )
                              </span>
                            )}
                          </>
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes Section */}
          {wod.notes && (
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                Notes
              </h3>
              <div className="bg-card border border-border rounded-2xl p-4">
                <p className="text-sm">{wod.notes}</p>
              </div>
            </div>
          )}

          {/* Personal Best */}
          {bestResult && (
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                Personal Best
              </h3>
              <div className="bg-success/10 border border-success/20 rounded-2xl p-6 text-center">
                <div className="text-3xl font-semibold text-success mb-1">
                  {formatResult(bestResult)}
                </div>
                <p className="text-sm text-muted-foreground">{formatDate(bestResult.date)}</p>
              </div>
            </div>
          )}

          {/* Results History */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-muted-foreground">
                Results ({allResults.length})
              </h3>
              <Button onClick={onAddResult} size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add Result
              </Button>
            </div>
            
            {loadingResults ? (
              <div className="space-y-2">
                {[1, 2].map(i => (
                  <div key={i} className="h-20 bg-muted animate-pulse rounded-2xl"></div>
                ))}
              </div>
            ) : allResults.length === 0 ? (
              <div className="bg-card border border-border border-dashed rounded-2xl p-6 text-center">
                <p className="text-sm text-muted-foreground mb-4">
                  No results recorded yet
                </p>
                <Button onClick={onAddResult}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Your First Result
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {allResults.map((result, index) => {
                  const previousResult = allResults[index + 1];
                  const improvement = previousResult ? calculateImprovement(result, previousResult) : null;
                  const isBest = bestResult && result.id === bestResult.id;

                  return (
                    <Card key={result.id} className={`p-4 ${isBest ? 'border-success/40 bg-success/5' : ''}`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-lg font-semibold">{formatResult(result)}</span>
                            {isBest && (
                              <Badge variant="outline" className="text-xs border-success text-success">
                                PR
                              </Badge>
                            )}
                            {result.team_size && result.team_size > 1 && (
                              <Badge variant="outline" className="text-xs">
                                Team of {result.team_size}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Calendar className="w-3 h-3" />
                            <span>{formatDate(result.date)}</span>
                          </div>
                          {result.notes && (
                            <p className="text-sm text-muted-foreground mt-2">{result.notes}</p>
                          )}
                        </div>
                        {improvement !== null && (
                          <div className={`flex items-center gap-1 ${improvement > 0 ? 'text-success' : improvement < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                            {improvement > 0 ? (
                              <TrendingUp className="w-4 h-4" />
                            ) : improvement < 0 ? (
                              <TrendingDown className="w-4 h-4" />
                            ) : null}
                            <span className="text-sm font-semibold">
                              {improvement > 0 ? '+' : ''}{improvement}%
                            </span>
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
