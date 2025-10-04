import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase/client';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Separator } from './ui/separator';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import { Avatar, AvatarFallback } from './ui/avatar';
import { User, Target, Flame, Award, LogOut, ArrowLeft } from 'lucide-react';

interface ProfileTabProps {
  accessToken: string;
  onSignOut: () => void;
  onBack?: () => void;
}

interface Profile {
  display_name: string;
  units: 'kg' | 'lb';
}

interface Stats {
  totalWods: number;
  prs: number;
  streak: number;
}

export function ProfileTab({ accessToken, onSignOut, onBack }: ProfileTabProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchProfile();
    fetchStats();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/profile`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data.profile) {
          setProfile(data.profile);
          return;
        }
      }
      
      throw new Error('Backend unavailable');
    } catch (error) {
      console.log('Backend unavailable, using localStorage fallback for profile');
      
      // Fallback: Get profile from localStorage
      const storedProfile = localStorage.getItem('user_profile');
      if (storedProfile) {
        const parsedProfile = JSON.parse(storedProfile);
        setProfile(parsedProfile);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/stats`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data.stats) {
          setStats(data.stats);
          return;
        }
      }
      
      throw new Error('Backend unavailable');
    } catch (error) {
      console.log('Backend unavailable, using default stats');
      
      // Fallback: Use default stats
      setStats({
        totalWods: 0,
        prs: 0,
        streak: 0
      });
    }
  };

  const handleUpdateUnits = async (newUnits: 'kg' | 'lb') => {
    if (!newUnits) return;

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/profile`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ units: newUnits }),
        }
      );

      if (response.ok) {
        setProfile((prev) => prev ? { ...prev, units: newUnits } : null);
        return;
      }
      
      throw new Error('Backend unavailable');
    } catch (error) {
      console.log('Backend unavailable, updating localStorage for profile units');
      
      // Fallback: Update localStorage
      const storedProfile = localStorage.getItem('user_profile');
      if (storedProfile) {
        const parsedProfile = JSON.parse(storedProfile);
        parsedProfile.units = newUnits;
        localStorage.setItem('user_profile', JSON.stringify(parsedProfile));
        setProfile((prev) => prev ? { ...prev, units: newUnits } : null);
      }
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    onSignOut();
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <div className="px-4 py-3 border-b border-border bg-card">
        <div className="flex items-center gap-3">
          {onBack && (
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
          )}
          <h1 className="text-xl font-semibold">Profile</h1>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="p-4">
          {/* User Card */}
          <div className="bg-card border border-border rounded-2xl p-6 mb-6">
            <div className="flex items-center gap-4 mb-4">
              <Avatar className="w-16 h-16">
                <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                  {profile?.display_name ? getInitials(profile.display_name) : <User className="w-6 h-6" />}
                </AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-xl font-semibold">
                  {profile?.display_name || 'User'}
                </h2>
                <p className="text-sm text-muted-foreground">CrossFit Athlete</p>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-muted-foreground mb-3 px-1">
              Quick Stats
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-card border border-border rounded-xl p-4 text-center">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                  <Target className="w-4 h-4 text-primary" />
                </div>
                <div className="text-2xl font-semibold mb-1">
                  {stats?.totalWods || 0}
                </div>
                <div className="text-xs text-muted-foreground">Total WODs</div>
              </div>

              <div className="bg-card border border-border rounded-xl p-4 text-center">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                  <Award className="w-4 h-4 text-primary" />
                </div>
                <div className="text-2xl font-semibold mb-1">
                  {stats?.prs || 0}
                </div>
                <div className="text-xs text-muted-foreground">PRs</div>
              </div>

              <div className="bg-card border border-border rounded-xl p-4 text-center">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                  <Flame className="w-4 h-4 text-primary" />
                </div>
                <div className="text-2xl font-semibold mb-1">
                  {stats?.streak || 0}
                </div>
                <div className="text-xs text-muted-foreground">Day Streak</div>
              </div>
            </div>
          </div>

          {/* Settings */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-muted-foreground mb-3 px-1">
              Settings
            </h3>
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="p-4">
                <label className="text-sm font-medium mb-3 block">
                  Preferred Units
                </label>
                <ToggleGroup
                  type="single"
                  value={profile?.units || 'kg'}
                  onValueChange={(value) => value && handleUpdateUnits(value as 'kg' | 'lb')}
                  className="justify-start"
                >
                  <ToggleGroupItem value="kg" className="flex-1">
                    Kilograms
                  </ToggleGroupItem>
                  <ToggleGroupItem value="lb" className="flex-1">
                    Pounds
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>
          </div>

          {/* Sign Out */}
          <Button
            variant="destructive"
            onClick={handleSignOut}
            className="w-full"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}
