import { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { Skeleton } from './ui/skeleton';
import { User, TrendingUp, TrendingDown, Activity, Target, Award, Zap, Calendar, Sparkles } from 'lucide-react';
import { projectId } from '../utils/supabase/info';
import { 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  Radar, 
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

interface PerformanceData {
  domain: string;
  score: number;
  trend: 'up' | 'down' | 'stable';
  recentWorkouts: number;
  description: string;
}

interface ProgressMetric {
  wodId: string;
  wodTitle: string;
  type: string;
  improvement: number; // percentage
  oldValue: number;
  newValue: number;
  metric: string;
}

interface PersonalRecord {
  wodTitle: string;
  value: string;
  date: string;
  isRecent: boolean;
}

interface PerformanceTabProps {
  accessToken: string;
  onProfileClick: () => void;
}

const FITNESS_DOMAINS = [
  { 
    name: 'Cardiovascular Endurance',
    description: 'Ability to sustain prolonged exercise',
    keywords: ['run', 'row', 'bike', 'assault', 'ski']
  },
  { 
    name: 'Stamina',
    description: 'Process and deliver energy over time',
    keywords: ['amrap', 'emom', 'chipper']
  },
  { 
    name: 'Strength',
    description: 'Ability to apply force',
    keywords: ['deadlift', 'squat', 'press', 'clean', 'snatch', 'jerk']
  },
  { 
    name: 'Flexibility',
    description: 'Maximize range of motion',
    keywords: ['overhead', 'squat', 'snatch', 'pistol']
  },
  { 
    name: 'Power',
    description: 'Apply maximum force quickly',
    keywords: ['clean', 'snatch', 'jerk', 'jump', 'throw', 'wall ball']
  },
  { 
    name: 'Speed',
    description: 'Minimize time in movement',
    keywords: ['sprint', 'run', 'double under', 'box jump']
  },
  { 
    name: 'Coordination',
    description: 'Combine movement patterns',
    keywords: ['double under', 'muscle up', 'rope climb', 'snatch']
  },
  { 
    name: 'Agility',
    description: 'Minimize transition time',
    keywords: ['box jump', 'burpee', 'shuttle']
  },
  { 
    name: 'Balance',
    description: 'Control body placement',
    keywords: ['pistol', 'handstand', 'lunge', 'single leg']
  },
  { 
    name: 'Accuracy',
    description: 'Control movement direction',
    keywords: ['wall ball', 'target', 'thruster', 'handstand']
  },
];

export function PerformanceTab({ accessToken, onProfileClick }: PerformanceTabProps) {
  const [performanceData, setPerformanceData] = useState<PerformanceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalWorkouts, setTotalWorkouts] = useState(0);
  const [overallScore, setOverallScore] = useState(0);
  const [progressMetrics, setProgressMetrics] = useState<ProgressMetric[]>([]);
  const [personalRecords, setPersonalRecords] = useState<PersonalRecord[]>([]);
  const [progressOverTime, setProgressOverTime] = useState<any[]>([]);
  const [improvementRate, setImprovementRate] = useState(0);
  const [balanceTimeline, setBalanceTimeline] = useState<any[]>([]);
  const [aiAdvice, setAiAdvice] = useState<string>('');
  const [isLoadingAdvice, setIsLoadingAdvice] = useState(false);

  useEffect(() => {
    fetchPerformanceData();
  }, []);

  const fetchPerformanceData = async () => {
    setLoading(true);
    try {
      // Fetch WODs with all their results
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods/results`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        const wods = data.wods || [];
        
        // Analyze performance across domains
        const analysis = analyzePerformance(wods);
        setPerformanceData(analysis.domainScores);
        setTotalWorkouts(analysis.totalWorkouts);
        setOverallScore(analysis.overallScore);
        
        // Calculate progress metrics
        const progress = calculateProgress(wods);
        setProgressMetrics(progress.improvements);
        setPersonalRecords(progress.personalRecords);
        setProgressOverTime(progress.progressOverTime);
        setImprovementRate(progress.improvementRate);
        
        // Calculate balance score timeline
        const timeline = calculateBalanceTimeline(wods);
        setBalanceTimeline(timeline);
        
        // Generate AI advice
        if (analysis.domainScores.length > 0) {
          generateAIAdvice(analysis.domainScores, progress, analysis.overallScore);
        }
      }
    } catch (error) {
      console.error('Error fetching performance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateAIAdvice = (domains: PerformanceData[], progress: any, overallScore: number) => {
    setIsLoadingAdvice(true);
    
    // Generate intelligent advice based on performance data
    setTimeout(() => {
      try {
        let advice = '';
        
        // Analyze balance
        const weakDomains = domains.slice(-3).reverse();
        const strongDomains = domains.slice(0, 3);
        const scoreVariance = Math.max(...domains.map(d => d.score)) - Math.min(...domains.map(d => d.score));
        
        // Build advice based on data
        if (overallScore < 30) {
          advice = `Great start! Focus on consistency first. Try adding workouts that target ${weakDomains[0].domain.toLowerCase()} and ${weakDomains[1].domain.toLowerCase()}. Even 2-3 sessions per week will build a strong foundation across all fitness domains.`;
        } else if (overallScore < 60) {
          if (scoreVariance > 40) {
            advice = `Your training is developing well, but there's room for better balance. Consider adding more ${weakDomains[0].domain.toLowerCase()} work—try incorporating movements like ${getMovementSuggestion(weakDomains[0].domain)} into your routine. This will round out your overall fitness.`;
          } else {
            advice = `Solid progress! You're building a well-rounded base. To continue improving, focus on progressive overload in your weaker areas: ${weakDomains[0].domain.toLowerCase()} and ${weakDomains[1].domain.toLowerCase()}. Small, consistent improvements add up quickly.`;
          }
        } else if (overallScore < 80) {
          if (progress.improvementRate > 5) {
            advice = `Excellent momentum! You're improving at ${progress.improvementRate}% on average. Keep pushing your limits in ${weakDomains[0].domain.toLowerCase()} to achieve even better balance. Consider testing benchmark WODs monthly to track your progress.`;
          } else {
            advice = `Strong training balance! To break through any plateaus, try periodizing your training: spend 2-3 weeks emphasizing ${weakDomains[0].domain.toLowerCase()} and ${weakDomains[1].domain.toLowerCase()}, then rotate focus. Variety drives adaptation.`;
          }
        } else {
          advice = `Outstanding! Your training is exceptionally balanced. To maintain this level, continue varying your workouts and don't neglect ${weakDomains[0].domain.toLowerCase()}. Challenge yourself with new movements and higher intensities to keep progressing.`;
        }
        
        setAiAdvice(advice);
      } catch (error) {
        console.error('Error generating advice:', error);
        setAiAdvice('');
      } finally {
        setIsLoadingAdvice(false);
      }
    }, 800);
  };

  const getMovementSuggestion = (domain: string): string => {
    const suggestions: { [key: string]: string } = {
      'Cardiovascular Endurance': 'rowing, running, or assault bike intervals',
      'Stamina': 'longer AMRAPs or chipper-style workouts',
      'Strength': 'heavy deadlifts, squats, or Olympic lifts',
      'Flexibility': 'overhead squats and deep squat holds',
      'Power': 'box jumps, wall balls, or power cleans',
      'Speed': 'sprint intervals or double-unders',
      'Coordination': 'double-unders, muscle-ups, or rope climbs',
      'Agility': 'box jump overs or burpee variations',
      'Balance': 'pistol squats or single-leg movements',
      'Accuracy': 'wall balls or handstand work',
    };
    return suggestions[domain] || 'varied functional movements';
  };

  const calculateProgress = (wods: any[]) => {
    const improvements: ProgressMetric[] = [];
    const personalRecords: PersonalRecord[] = [];
    const progressTimeline: any[] = [];
    let totalImprovements = 0;
    let improvementCount = 0;

    wods.forEach(wod => {
      if (!wod.results || wod.results.length < 2) return;

      // Sort results by date (newest first)
      const sortedResults = [...wod.results].sort((a, b) => 
        new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      // Calculate improvement between most recent and second most recent
      const newest = sortedResults[0];
      const previous = sortedResults[1];
      
      let improvement = 0;
      let oldValue = 0;
      let newValue = 0;
      let metric = '';

      if (wod.type === 'FOR_TIME' && newest.time_seconds && previous.time_seconds) {
        oldValue = previous.time_seconds;
        newValue = newest.time_seconds;
        improvement = ((oldValue - newValue) / oldValue) * 100;
        metric = 'time';
      } else if (wod.type === 'AMRAP' && newest.rounds !== undefined && previous.rounds !== undefined) {
        oldValue = previous.rounds + (previous.extra_reps || 0) / 100;
        newValue = newest.rounds + (newest.extra_reps || 0) / 100;
        improvement = ((newValue - oldValue) / oldValue) * 100;
        metric = 'rounds';
      }

      if (improvement !== 0) {
        improvements.push({
          wodId: wod.id,
          wodTitle: wod.title,
          type: wod.type,
          improvement: Math.round(improvement),
          oldValue,
          newValue,
          metric,
        });
        totalImprovements += improvement;
        improvementCount++;
      }

      // Find personal record
      let bestResult = sortedResults[0];
      if (wod.type === 'FOR_TIME') {
        bestResult = sortedResults.reduce((best, current) => 
          (current.time_seconds && (!best.time_seconds || current.time_seconds < best.time_seconds)) ? current : best
        );
      } else if (wod.type === 'AMRAP') {
        bestResult = sortedResults.reduce((best, current) => {
          const currentScore = (current.rounds || 0) + (current.extra_reps || 0) / 100;
          const bestScore = (best.rounds || 0) + (best.extra_reps || 0) / 100;
          return currentScore > bestScore ? current : best;
        });
      }

      const isRecent = sortedResults.indexOf(bestResult) === 0;
      let prValue = '';
      if (wod.type === 'FOR_TIME' && bestResult.time_seconds) {
        const mins = Math.floor(bestResult.time_seconds / 60);
        const secs = bestResult.time_seconds % 60;
        prValue = `${mins}:${secs.toString().padStart(2, '0')}`;
      } else if (wod.type === 'AMRAP') {
        prValue = `${bestResult.rounds || 0} + ${bestResult.extra_reps || 0}`;
      }

      if (prValue) {
        personalRecords.push({
          wodTitle: wod.title,
          value: prValue,
          date: bestResult.date,
          isRecent,
        });
      }

      // Build progress timeline
      sortedResults.reverse().forEach((result, index) => {
        let value = 0;
        if (wod.type === 'FOR_TIME' && result.time_seconds) {
          value = result.time_seconds;
        } else if (wod.type === 'AMRAP') {
          value = (result.rounds || 0) + (result.extra_reps || 0) / 100;
        }
        
        if (value > 0) {
          progressTimeline.push({
            date: new Date(result.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            value,
            wod: wod.title,
            index,
          });
        }
      });
    });

    // Sort improvements by magnitude
    improvements.sort((a, b) => Math.abs(b.improvement) - Math.abs(a.improvement));

    // Sort PRs by recency
    personalRecords.sort((a, b) => {
      if (a.isRecent && !b.isRecent) return -1;
      if (!a.isRecent && b.isRecent) return 1;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    const avgImprovement = improvementCount > 0 ? totalImprovements / improvementCount : 0;

    return {
      improvements: improvements.slice(0, 5),
      personalRecords: personalRecords.slice(0, 5),
      progressOverTime: progressTimeline.slice(-10),
      improvementRate: Math.round(avgImprovement),
    };
  };

  const calculateBalanceTimeline = (wods: any[]) => {
    // Get all workout results with dates
    const allResults: Array<{ date: Date; wod: any }> = [];
    
    wods.forEach(wod => {
      if (wod.results && wod.results.length > 0) {
        wod.results.forEach((result: any) => {
          allResults.push({
            date: new Date(result.date),
            wod: wod,
          });
        });
      }
    });

    // Sort by date
    allResults.sort((a, b) => a.date.getTime() - b.date.getTime());

    if (allResults.length === 0) return [];

    // Calculate balance score at key points in time
    const timeline: any[] = [];
    const minPoints = 5;
    const maxPoints = 10;
    
    // Determine how many points to show based on data
    const pointCount = Math.min(maxPoints, Math.max(minPoints, allResults.length));
    const step = Math.max(1, Math.floor(allResults.length / pointCount));

    for (let i = step - 1; i < allResults.length; i += step) {
      // Get all workouts up to this point
      const wodsUpToNow = allResults.slice(0, i + 1);
      
      // Group by WOD
      const wodMap = new Map();
      wodsUpToNow.forEach(({ wod, date }) => {
        if (!wodMap.has(wod.id)) {
          wodMap.set(wod.id, { ...wod, results: [] });
        }
        wodMap.get(wod.id).results.push({ date: date.toISOString() });
      });

      const wodsSnapshot = Array.from(wodMap.values());
      const analysis = analyzePerformance(wodsSnapshot);
      
      timeline.push({
        date: allResults[i].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        score: analysis.overallScore,
        workouts: i + 1,
      });
    }

    // Always include the final point if not already included
    if (timeline.length === 0 || timeline[timeline.length - 1].workouts !== allResults.length) {
      const wodMap = new Map();
      allResults.forEach(({ wod, date }) => {
        if (!wodMap.has(wod.id)) {
          wodMap.set(wod.id, { ...wod, results: [] });
        }
        wodMap.get(wod.id).results.push({ date: date.toISOString() });
      });

      const wodsSnapshot = Array.from(wodMap.values());
      const analysis = analyzePerformance(wodsSnapshot);
      
      timeline.push({
        date: allResults[allResults.length - 1].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        score: analysis.overallScore,
        workouts: allResults.length,
      });
    }

    return timeline;
  };

  const analyzePerformance = (wods: any[]) => {
    // Count workouts with results
    const wodsWithResults = wods.filter(w => w.results && w.results.length > 0);
    const totalWorkouts = wodsWithResults.reduce((sum, w) => sum + w.results.length, 0);

    // Initialize domain tracking
    const domainCounts: { [key: string]: number } = {};
    const domainRecency: { [key: string]: number[] } = {};

    FITNESS_DOMAINS.forEach(domain => {
      domainCounts[domain.name] = 0;
      domainRecency[domain.name] = [];
    });

    // Analyze each workout
    wodsWithResults.forEach((wod, wodIndex) => {
      const wodText = `${wod.title} ${wod.type} ${JSON.stringify(wod.movements)}`.toLowerCase();
      
      wod.results.forEach((result: any, resultIndex: number) => {
        const recencyWeight = totalWorkouts - (wodIndex * wod.results.length + resultIndex);

        FITNESS_DOMAINS.forEach(domain => {
          const matches = domain.keywords.some(keyword => wodText.includes(keyword));
          
          if (matches) {
            domainCounts[domain.name]++;
            domainRecency[domain.name].push(recencyWeight);
          }
        });

        // Type-based domain mapping
        if (wod.type === 'AMRAP' || wod.type === 'EMOM') {
          domainCounts['Stamina']++;
          domainRecency['Stamina'].push(recencyWeight);
        }
        if (wod.type === 'FOR_TIME') {
          domainCounts['Speed']++;
          domainRecency['Speed'].push(recencyWeight);
        }
        if (wod.type === 'STRENGTH') {
          domainCounts['Strength']++;
          domainRecency['Strength'].push(recencyWeight);
        }
      });
    });

    // Calculate scores and trends
    const domainScores: PerformanceData[] = FITNESS_DOMAINS.map(domain => {
      const count = domainCounts[domain.name];
      const recency = domainRecency[domain.name];
      
      const frequencyScore = totalWorkouts > 0 ? (count / totalWorkouts) * 100 : 0;
      const recencyScore = recency.length > 0 
        ? (recency.reduce((a, b) => a + b, 0) / (recency.length * totalWorkouts)) * 100 
        : 0;
      const score = Math.round((frequencyScore * 0.6 + recencyScore * 0.4));

      const recentCount = recency.filter(r => r > totalWorkouts * 0.5).length;
      const olderCount = recency.length - recentCount;
      let trend: 'up' | 'down' | 'stable' = 'stable';
      if (recentCount > olderCount * 1.5) trend = 'up';
      else if (olderCount > recentCount * 1.5) trend = 'down';

      return {
        domain: domain.name,
        score: score,
        trend: trend,
        recentWorkouts: count,
        description: domain.description,
      };
    });

    const avgScore = domainScores.reduce((sum, d) => sum + d.score, 0) / domainScores.length;

    return {
      domainScores: domainScores.sort((a, b) => b.score - a.score),
      totalWorkouts,
      overallScore: Math.round(avgScore),
    };
  };

  // Gradient from gray (0) to orange (100)
  const getScoreColorStyle = (score: number) => {
    // Interpolate between gray #6B7280 and orange #FF6A00
    const t = Math.min(Math.max(score / 100, 0), 1); // Normalize to 0-1
    const grayR = 107, grayG = 114, grayB = 128;
    const orangeR = 255, orangeG = 106, orangeB = 0;
    
    const r = Math.round(grayR + (orangeR - grayR) * t);
    const g = Math.round(grayG + (orangeG - grayG) * t);
    const b = Math.round(grayB + (orangeB - grayB) * t);
    
    return { color: `rgb(${r}, ${g}, ${b})` };
  };

  const getProgressBarStyle = (score: number) => {
    // Interpolate between gray #6B7280 and orange #FF6A00
    const t = Math.min(Math.max(score / 100, 0), 1); // Normalize to 0-1
    const grayR = 107, grayG = 114, grayB = 128;
    const orangeR = 255, orangeG = 106, orangeB = 0;
    
    const r = Math.round(grayR + (orangeR - grayR) * t);
    const g = Math.round(grayG + (orangeG - grayG) * t);
    const b = Math.round(grayB + (orangeB - grayB) * t);
    
    return { backgroundColor: `rgb(${r}, ${g}, ${b})` };
  };

  const radarData = performanceData.slice(0, 8).map(d => ({
    domain: d.domain.split(' ')[0],
    score: d.score,
    fullMark: 100,
  }));

  const formatImprovement = (metric: ProgressMetric) => {
    if (metric.metric === 'time') {
      const oldMins = Math.floor(metric.oldValue / 60);
      const oldSecs = Math.round(metric.oldValue % 60);
      const newMins = Math.floor(metric.newValue / 60);
      const newSecs = Math.round(metric.newValue % 60);
      return `${oldMins}:${oldSecs.toString().padStart(2, '0')} → ${newMins}:${newSecs.toString().padStart(2, '0')}`;
    } else {
      return `${metric.oldValue.toFixed(0)} → ${metric.newValue.toFixed(0)} rounds`;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border bg-card flex-shrink-0">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Performance</h1>
          <Button variant="ghost" size="sm" onClick={onProfileClick}>
            <User className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="h-32 bg-muted animate-pulse rounded-2xl"></div>
              <div className="h-32 bg-muted animate-pulse rounded-2xl"></div>
            </div>
            <div className="h-64 bg-muted animate-pulse rounded-2xl"></div>
            {[1, 2, 3].map(i => (
              <div key={i} className="h-20 bg-muted animate-pulse rounded-2xl"></div>
            ))}
          </div>
        ) : totalWorkouts === 0 ? (
          <div className="flex flex-col items-center justify-center h-full px-4 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <TrendingUp className="w-8 h-8 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Data Yet</h2>
            <p className="text-sm text-muted-foreground max-w-xs">
              Complete some workouts and log results to see your performance analysis and track your progress.
            </p>
          </div>
        ) : (
          <div className="p-4 space-y-4">
            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="p-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center">
                    <Target className="w-3.5 h-3.5 text-primary" />
                  </div>
                </div>
                <div className="flex items-end gap-1">
                  <span className="text-2xl font-semibold">{overallScore}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Balance Score
                </p>
              </Card>

              <Card className="p-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center">
                    <Activity className="w-3.5 h-3.5 text-foreground" />
                  </div>
                </div>
                <div className="flex items-end gap-1">
                  <span className="text-2xl font-semibold">{totalWorkouts}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Total Results
                </p>
              </Card>

              <Card className={`p-3 ${improvementRate > 0 ? 'bg-success/10 border-success/20' : improvementRate < 0 ? 'bg-destructive/10 border-destructive/20' : ''}`}>
                <div className="flex items-center gap-2 mb-1">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center ${improvementRate > 0 ? 'bg-success/20' : improvementRate < 0 ? 'bg-destructive/20' : 'bg-secondary'}`}>
                    <Zap className={`w-3.5 h-3.5 ${improvementRate > 0 ? 'text-success' : improvementRate < 0 ? 'text-destructive' : 'text-foreground'}`} />
                  </div>
                </div>
                <div className="flex items-end gap-1">
                  <span className={`text-2xl font-semibold ${improvementRate > 0 ? 'text-success' : improvementRate < 0 ? 'text-destructive' : ''}`}>
                    {improvementRate > 0 ? '+' : ''}{improvementRate}%
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Avg Progress
                </p>
              </Card>
            </div>

            {/* Recent Improvements */}
            {progressMetrics.length > 0 && (
              <Card className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold">Recent Progress</h3>
                </div>
                <div className="space-y-2">
                  {progressMetrics.slice(0, 3).map((metric, index) => (
                    <div key={index} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{metric.wodTitle}</p>
                        <p className="text-xs text-muted-foreground">{formatImprovement(metric)}</p>
                      </div>
                      <Badge 
                        variant={metric.improvement > 0 ? 'default' : 'secondary'}
                        className={metric.improvement > 0 ? 'bg-success hover:bg-success' : 'bg-destructive hover:bg-destructive'}
                      >
                        {metric.improvement > 0 ? '+' : ''}{metric.improvement}%
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Personal Records */}
            {personalRecords.length > 0 && (
              <Card className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Award className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold">Personal Records</h3>
                </div>
                <div className="space-y-2">
                  {personalRecords.slice(0, 3).map((pr, index) => (
                    <div key={index} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium">{pr.wodTitle}</p>
                          {pr.isRecent && (
                            <Badge variant="outline" className="text-xs border-primary text-primary">
                              New!
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {new Date(pr.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                      </div>
                      <span className="text-sm font-semibold">{pr.value}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Progress Timeline */}
            {progressOverTime.length > 0 && (
              <Card className="p-4">
                <h3 className="text-sm font-semibold mb-3">Progress Timeline</h3>
                <div className="w-full" style={{ height: '180px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progressOverTime}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                      />
                      <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px'
                        }}
                        labelStyle={{ color: 'hsl(var(--foreground))' }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="value" 
                        stroke="hsl(var(--primary))" 
                        strokeWidth={2}
                        dot={{ fill: 'hsl(var(--primary))', r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            {/* Training Balance - Radar Chart */}
            <Card className="p-4">
              <h3 className="text-sm font-semibold mb-3">Training Balance</h3>
              <div className="w-full" style={{ height: '240px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="hsl(var(--border))" />
                    <PolarAngleAxis 
                      dataKey="domain" 
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                    />
                    <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} />
                    <Radar 
                      name="Score" 
                      dataKey="score" 
                      stroke="hsl(var(--primary))" 
                      fill="hsl(var(--primary))" 
                      fillOpacity={0.3}
                      strokeWidth={2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* AI-Generated Advice */}
            {(isLoadingAdvice || aiAdvice) && (
              <Card className="p-4 bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold mb-2">AI Coach Insights</h3>
                    {isLoadingAdvice ? (
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-5/6" />
                        <Skeleton className="h-4 w-4/6" />
                      </div>
                    ) : (
                      <p className="text-sm text-foreground/90 leading-relaxed">
                        {aiAdvice}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {/* Balance Score Timeline */}
            {balanceTimeline.length > 0 && (
              <Card className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold">Balance Score Over Time</h3>
                </div>
                <div className="w-full" style={{ height: '200px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={balanceTimeline}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                      />
                      <YAxis 
                        domain={[0, 100]}
                        tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px'
                        }}
                        labelStyle={{ color: 'hsl(var(--foreground))' }}
                        formatter={(value: any, name: string) => {
                          if (name === 'score') return [value, 'Balance Score'];
                          return [value, name];
                        }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="score" 
                        stroke="hsl(var(--primary))" 
                        strokeWidth={2.5}
                        dot={{ fill: 'hsl(var(--primary))', r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Shows how balanced your training has been across the 10 fitness domains
                </p>
              </Card>
            )}

            {/* Domain Breakdown */}
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3 px-1">
                Fitness Domains
              </h3>
              <div className="space-y-2">
                {performanceData.slice(0, 5).map((domain) => (
                  <Card key={domain.domain} className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold">{domain.domain}</h4>
                        <p className="text-xs text-muted-foreground">{domain.recentWorkouts} workouts</p>
                      </div>
                      <span className="text-xl font-semibold" style={getScoreColorStyle(domain.score)}>
                        {domain.score}
                      </span>
                    </div>
                    <div className="relative w-full h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="absolute left-0 top-0 h-full rounded-full transition-all"
                        style={{ width: `${domain.score}%`, ...getProgressBarStyle(domain.score) }}
                      />
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            {/* Bottom spacing for nav */}
            <div className="h-4"></div>
          </div>
        )}
      </div>
    </div>
  );
}
