import { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { ArrowLeft } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { projectId } from '../utils/supabase/info';

interface Movement {
  id: string;
  name: string;
  category: string;
  equipment: string;
  description: string;
  tips: string;
  image?: string;
}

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
    reps?: number;
    load?: number;
    load_unit?: string;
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

interface MovementDetailProps {
  movement: Movement;
  onBack: () => void;
  accessToken: string;
}

export function MovementDetail({ movement, onBack, accessToken }: MovementDetailProps) {
  const tipsArray = movement.tips.split('.').filter((tip) => tip.trim());
  const [recentWods, setRecentWods] = useState<WOD[]>([]);
  const [isLoadingWods, setIsLoadingWods] = useState(true);

  useEffect(() => {
    fetchRecentWods();
  }, [movement.name]);

  const fetchRecentWods = async () => {
    setIsLoadingWods(true);
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        // Filter WODs that contain this movement
        const filtered = data.wods.filter((wod: WOD) => 
          wod.movements.some(m => m.name.toLowerCase() === movement.name.toLowerCase())
        );
        // Sort by latest result date or created date, and take the most recent 5
        const sorted = filtered.sort((a: any, b: any) => {
          const dateA = a.latest_result?.date || a.created_at;
          const dateB = b.latest_result?.date || b.created_at;
          return new Date(dateB).getTime() - new Date(dateA).getTime();
        }).slice(0, 5);
        setRecentWods(sorted);
      }
    } catch (error) {
      console.error('Error fetching recent WODs:', error);
    } finally {
      setIsLoadingWods(false);
    }
  };

  const formatWodPreview = (wod: WOD) => {
    if (wod.latest_result?.result_text) {
      return wod.latest_result.result_text;
    }
    if (wod.type === 'AMRAP') {
      return `${wod.time_limit} min AMRAP`;
    }
    if (wod.type === 'FOR_TIME') {
      return wod.rounds ? `${wod.rounds} rounds for time` : 'For Time';
    }
    if (wod.type === 'EMOM') {
      return 'EMOM';
    }
    return 'Strength';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="fixed inset-0 bg-background flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border bg-card">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-xl font-semibold">Movement</h1>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {/* Hero Image */}
        <div className="aspect-[4/3] bg-secondary relative overflow-hidden">
          <ImageWithFallback
            src={movement.image || `https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&q=80`}
            alt={movement.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-4 flex flex-col gap-6">
          {/* Header */}
          <div>
            <h2 className="text-2xl font-semibold mb-2">{movement.name}</h2>
            <div className="flex gap-2">
              <Badge variant="default" className="bg-primary text-primary-foreground">
                {movement.category}
              </Badge>
              <Badge variant="outline">
                {movement.equipment}
              </Badge>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground mb-2">
              Description
            </h3>
            <p className="text-sm">{movement.description}</p>
          </div>

          {/* Coaching Tips */}
          {tipsArray.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                Coaching Tips
              </h3>
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                {tipsArray.map((tip, index) => (
                  <div
                    key={index}
                    className={`p-4 ${
                      index < tipsArray.length - 1 ? 'border-b border-border' : ''
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center flex-shrink-0 text-sm font-medium">
                        {index + 1}
                      </div>
                      <p className="text-sm flex-1">{tip.trim()}.</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent WODs */}
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground mb-3">
              Recent WODs
            </h3>
            {isLoadingWods ? (
              <div className="bg-card border border-border border-dashed rounded-2xl p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  Loading...
                </p>
              </div>
            ) : recentWods.length === 0 ? (
              <div className="bg-card border border-border border-dashed rounded-2xl p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  No recent WODs with this movement
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {recentWods.map((wod) => (
                  <div
                    key={wod.id}
                    className="bg-card border border-border rounded-2xl p-4"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h4 className="font-semibold">{wod.title}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="secondary" className="text-xs">
                            {wod.type.replace('_', ' ')}
                          </Badge>
                          {wod.latest_result?.date && (
                            <span className="text-xs text-muted-foreground">
                              {formatDate(wod.latest_result.date)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatWodPreview(wod)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
