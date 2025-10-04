import { useState, useEffect } from 'react';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { Search, Dumbbell as DumbbellIcon, Plus, User } from 'lucide-react';

interface Movement {
  id: string;
  name: string;
  category: string;
  equipment: string;
  description: string;
  tips: string;
  image?: string;
  custom?: boolean;
}

interface MovementsTabProps {
  accessToken: string;
  onViewMovement: (movement: Movement) => void;
  onAddMovement: () => void;
  onProfileClick: () => void;
}

export function MovementsTab({ accessToken, onViewMovement, onAddMovement, onProfileClick }: MovementsTabProps) {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [filteredMovements, setFilteredMovements] = useState<Movement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    fetchMovements();
  }, []);

  useEffect(() => {
    filterMovements();
  }, [searchQuery, selectedCategory, movements]);

  const fetchMovements = async () => {
    setIsLoading(true);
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
        if (data.movements) {
          setMovements(data.movements);
          setFilteredMovements(data.movements);
          return;
        }
      }
      
      // Fallback to localStorage if backend is unavailable
      throw new Error('Backend unavailable');
    } catch (error) {
      console.log('Backend unavailable, using localStorage fallback');
      const storedMovements = localStorage.getItem('movements_data');
      if (storedMovements) {
        const parsedMovements = JSON.parse(storedMovements);
        setMovements(parsedMovements);
        setFilteredMovements(parsedMovements);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const filterMovements = () => {
    let filtered = movements;

    if (searchQuery) {
      filtered = filtered.filter((m) =>
        m.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedCategory) {
      filtered = filtered.filter((m) => m.category === selectedCategory);
    }

    setFilteredMovements(filtered);
  };

  const categories = Array.from(new Set(movements.map((m) => m.category)));

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col h-full">
        <div className="px-4 py-3 border-b border-border bg-card shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl font-semibold">Movements</h1>
            <Button variant="ghost" size="sm" onClick={onProfileClick}>
              <User className="w-5 h-5" />
            </Button>
          </div>
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex-1 overflow-auto p-4">
          <div className="flex flex-col gap-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border bg-card shrink-0">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xl font-semibold">Movements</h1>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={onAddMovement}
              className="h-9 px-3"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Add
            </Button>
            <Button variant="ghost" size="sm" onClick={onProfileClick}>
              <User className="w-5 h-5" />
            </Button>
          </div>
        </div>
        
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search movements..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {categories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors ${
                selectedCategory === null
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto">
        {filteredMovements.length === 0 ? (
          <div className="flex items-center justify-center h-full p-8">
            <div className="text-center">
              <DumbbellIcon className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No movements found</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col">
            {filteredMovements.map((movement) => (
              <button
                key={movement.id}
                onClick={() => onViewMovement(movement)}
                className="px-4 py-3 border-b border-border text-left hover:bg-secondary/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {movement.image && (
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-secondary flex-shrink-0">
                      <ImageWithFallback
                        src={movement.image}
                        alt={movement.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold truncate">{movement.name}</h3>
                      {movement.custom && (
                        <Badge variant="default" className="text-xs flex-shrink-0">
                          Custom
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {movement.category}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {movement.equipment}
                      </Badge>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
