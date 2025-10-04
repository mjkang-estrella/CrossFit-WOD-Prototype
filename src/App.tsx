import { useState, useEffect } from 'react';
import { supabase } from './utils/supabase/client';
import { projectId, publicAnonKey } from './utils/supabase/info';
import { DEFAULT_MOVEMENTS } from './utils/movements-data';
import { Toaster } from './components/ui/sonner';
import { Splash } from './components/Splash';
import { SignIn } from './components/SignIn';
import { ProfileSetup } from './components/ProfileSetup';
import { BottomNav } from './components/BottomNav';
import { HistoryTab } from './components/HistoryTab';
import { MovementsTab } from './components/MovementsTab';
import { PerformanceTab } from './components/PerformanceTab';
import { ProfileTab } from './components/ProfileTab';
import { AddWodSheet } from './components/AddWodSheet';
import { EditWodSheet } from './components/EditWodSheet';
import { WodDetail } from './components/WodDetail';
import { AddResultSheet } from './components/AddResultSheet';
import { MovementDetail } from './components/MovementDetail';
import { AddMovementSheet } from './components/AddMovementSheet';

type AppState = 'splash' | 'signin' | 'setup' | 'main' | 'profile';
type Tab = 'history' | 'performance' | 'movements';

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

interface Movement {
  id: string;
  name: string;
  category: string;
  equipment: string;
  description: string;
  tips: string;
  image?: string;
}

export default function App() {
  const [appState, setAppState] = useState<AppState>('splash');
  const [activeTab, setActiveTab] = useState<Tab>('history');
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  
  // Sheet states
  const [showAddWod, setShowAddWod] = useState(false);
  const [showEditWod, setShowEditWod] = useState(false);
  const [showAddResult, setShowAddResult] = useState(false);
  const [showAddMovement, setShowAddMovement] = useState(false);
  
  // Detail views
  const [selectedWod, setSelectedWod] = useState<WOD | null>(null);
  const [selectedMovement, setSelectedMovement] = useState<Movement | null>(null);
  
  // Refresh trigger
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    // Check for existing session
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session) {
        setAccessToken(session.access_token);
        setUserId(session.user.id);
        
        // Check if profile is complete (backend first, then localStorage fallback)
        try {
          const response = await fetch(
            `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/profile`,
            {
              headers: {
                'Authorization': `Bearer ${session.access_token}`,
              },
            }
          );

          if (response.ok) {
            const data = await response.json();
            if (data.profile) {
              setAppState('main');
              return;
            }
          }
          
          throw new Error('Backend unavailable');
        } catch (error) {
          console.log('Backend unavailable, checking localStorage for profile');
          
          // Fallback: Check localStorage for profile
          const storedProfile = localStorage.getItem('user_profile');
          if (storedProfile) {
            console.log('Profile found in localStorage, proceeding to main app');
            setAppState('main');
          } else {
            setAppState('setup');
          }
        }
      }
    };

    checkSession();
    seedMovements();
  }, []);

  const seedMovements = async () => {
    try {
      // Try backend seed first (will work when deployment issue is resolved)
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/seed`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${publicAnonKey}`,
          },
        }
      );
      
      if (!response.ok) {
        throw new Error('Backend seed failed');
      }
    } catch (error) {
      console.log('Backend seeding unavailable, using frontend fallback');
      
      // Fallback: Store movements in localStorage for immediate availability
      // This ensures movements are available even when backend deployment fails
      const storedMovements = localStorage.getItem('movements_seeded');
      if (!storedMovements) {
        localStorage.setItem('movements_data', JSON.stringify(DEFAULT_MOVEMENTS));
        localStorage.setItem('movements_seeded', 'true');
        console.log('Movements seeded to localStorage:', DEFAULT_MOVEMENTS.length, 'movements');
      }
    }
  };

  const handleSplashComplete = () => {
    setAppState('signin');
  };

  const handleSignIn = (token: string, uid: string) => {
    setAccessToken(token);
    setUserId(uid);
    setAppState('main');
  };

  const handleNeedSetup = (token: string, uid: string) => {
    setAccessToken(token);
    setUserId(uid);
    setAppState('setup');
  };

  const handleSetupComplete = () => {
    setAppState('main');
  };

  const handleSignOut = () => {
    setAccessToken(null);
    setUserId(null);
    setAppState('signin');
    setActiveTab('history');
  };

  const handleShowProfile = () => {
    setAppState('profile');
  };

  const handleBackFromProfile = () => {
    setAppState('main');
  };

  const handleViewWod = (wod: WOD) => {
    setSelectedWod(wod);
  };

  const handleViewMovement = (movement: Movement) => {
    setSelectedMovement(movement);
  };

  const handleMovementClickFromWod = async (movementName: string) => {
    if (!accessToken) return;
    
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
        const movement = data.movements.find((m: Movement) => m.name === movementName);
        if (movement) {
          setSelectedMovement(movement);
        }
      }
    } catch (error) {
      console.error('Error fetching movement:', error);
    }
  };

  const handleAddWodSuccess = () => {
    setShowAddWod(false);
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleEditWodSuccess = async () => {
    setShowEditWod(false);
    setRefreshTrigger((prev) => prev + 1);
    
    // Refresh the selected WOD data
    if (selectedWod && accessToken) {
      try {
        const response = await fetch(
          `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods/${selectedWod.id}`,
          {
            headers: {
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        );
        if (response.ok) {
          const data = await response.json();
          setSelectedWod(data.wod);
        }
      } catch (error) {
        console.error('Error refreshing WOD:', error);
      }
    }
  };

  const handleAddResultSuccess = async () => {
    setShowAddResult(false);
    setRefreshTrigger((prev) => prev + 1);
    
    // Refresh the selected WOD to show the new result
    if (selectedWod && accessToken) {
      try {
        const response = await fetch(
          `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/wods/${selectedWod.id}`,
          {
            headers: {
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        );
        if (response.ok) {
          const data = await response.json();
          setSelectedWod(data.wod);
        }
      } catch (error) {
        console.error('Error refreshing WOD after adding result:', error);
      }
    }
  };

  const handleAddMovementSuccess = () => {
    setShowAddMovement(false);
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleDeleteWod = () => {
    setSelectedWod(null);
    setRefreshTrigger((prev) => prev + 1);
  };

  // Render splash screen
  if (appState === 'splash') {
    return <Splash onComplete={handleSplashComplete} />;
  }

  // Render sign in screen
  if (appState === 'signin') {
    return <SignIn onSignIn={handleSignIn} onNeedSetup={handleNeedSetup} />;
  }

  // Render profile setup screen
  if (appState === 'setup' && accessToken) {
    return (
      <ProfileSetup accessToken={accessToken} onComplete={handleSetupComplete} />
    );
  }

  // Render movement detail
  if (selectedMovement && accessToken) {
    return (
      <MovementDetail
        movement={selectedMovement}
        onBack={() => setSelectedMovement(null)}
        accessToken={accessToken}
      />
    );
  }

  // Render WOD detail
  if (selectedWod) {
    return (
      <>
        <WodDetail
          wod={selectedWod}
          onBack={() => setSelectedWod(null)}
          onAddResult={() => setShowAddResult(true)}
          onMovementClick={handleMovementClickFromWod}
          onDelete={handleDeleteWod}
          onEdit={() => setShowEditWod(true)}
          accessToken={accessToken!}
        />
        <EditWodSheet
          open={showEditWod}
          onClose={() => setShowEditWod(false)}
          wod={selectedWod}
          accessToken={accessToken!}
          onSuccess={handleEditWodSuccess}
        />
        <AddResultSheet
          open={showAddResult}
          onClose={() => setShowAddResult(false)}
          wod={selectedWod}
          accessToken={accessToken!}
          onSuccess={handleAddResultSuccess}
        />
      </>
    );
  }

  // Render profile page
  if (appState === 'profile' && accessToken) {
    return (
      <ProfileTab
        key={refreshTrigger}
        accessToken={accessToken}
        onSignOut={handleSignOut}
        onBack={handleBackFromProfile}
      />
    );
  }

  // Render main app
  if (appState === 'main' && accessToken) {
    return (
      <div className="fixed inset-0 bg-background flex flex-col max-w-md mx-auto">
        {/* Main Content */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'history' && (
            <HistoryTab
              key={refreshTrigger}
              accessToken={accessToken}
              onAddWod={() => setShowAddWod(true)}
              onViewWod={handleViewWod}
              onProfileClick={handleShowProfile}
            />
          )}
          {activeTab === 'performance' && (
            <PerformanceTab
              key={refreshTrigger}
              accessToken={accessToken}
              onProfileClick={handleShowProfile}
            />
          )}
          {activeTab === 'movements' && (
            <MovementsTab
              key={refreshTrigger}
              accessToken={accessToken}
              onViewMovement={handleViewMovement}
              onAddMovement={() => setShowAddMovement(true)}
              onProfileClick={handleShowProfile}
            />
          )}
        </div>

        {/* Bottom Navigation */}
        <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

        {/* Add WOD Sheet */}
        <AddWodSheet
          open={showAddWod}
          onClose={() => setShowAddWod(false)}
          accessToken={accessToken}
          onSuccess={handleAddWodSuccess}
        />

        {/* Add Movement Sheet */}
        <AddMovementSheet
          open={showAddMovement}
          onClose={() => setShowAddMovement(false)}
          accessToken={accessToken}
          onSuccess={handleAddMovementSuccess}
        />

        {/* Toast Notifications */}
        <Toaster />
      </div>
    );
  }

  return null;
}
