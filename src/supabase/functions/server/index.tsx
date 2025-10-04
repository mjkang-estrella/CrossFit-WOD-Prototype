import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Initialize Supabase client
const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

// Health check endpoint
app.get("/make-server-f46330d5/health", (c) => {
  return c.json({ status: "ok" });
});

// Auth - Sign up with email/password
app.post("/make-server-f46330d5/auth/signup", async (c) => {
  try {
    const { email, password, displayName } = await c.req.json();
    
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { display_name: displayName },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    });

    if (error) {
      console.log(`Error creating user during signup: ${error.message}`);
      return c.json({ error: error.message }, 400);
    }

    // Create profile
    await kv.set(`profile:${data.user.id}`, {
      id: data.user.id,
      display_name: displayName,
      units: 'kg',
      created_at: new Date().toISOString(),
    });

    return c.json({ user: data.user });
  } catch (error) {
    console.log(`Error in signup endpoint: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Profile - Get user profile
app.get("/make-server-f46330d5/profile", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const profile = await kv.get(`profile:${user.id}`);
    return c.json({ profile });
  } catch (error) {
    console.log(`Error fetching profile: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Profile - Update user profile
app.put("/make-server-f46330d5/profile", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const updates = await c.req.json();
    const existingProfile = await kv.get(`profile:${user.id}`) || {};
    
    const updatedProfile = {
      ...existingProfile,
      ...updates,
      id: user.id,
    };

    await kv.set(`profile:${user.id}`, updatedProfile);
    return c.json({ profile: updatedProfile });
  } catch (error) {
    console.log(`Error updating profile: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// WODs - Create a new WOD
app.post("/make-server-f46330d5/wods", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const wodData = await c.req.json();
    const wodId = `wod:${user.id}:${Date.now()}`;
    
    const wod = {
      id: wodId,
      user_id: user.id,
      ...wodData,
      created_at: new Date().toISOString(),
    };

    await kv.set(wodId, wod);
    
    // Add to user's WOD list
    const userWods = await kv.get(`user_wods:${user.id}`) || [];
    userWods.unshift(wodId);
    await kv.set(`user_wods:${user.id}`, userWods);

    return c.json({ wod });
  } catch (error) {
    console.log(`Error creating WOD: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// WODs - Get all WODs for current user
app.get("/make-server-f46330d5/wods", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const wodIds = await kv.get(`user_wods:${user.id}`) || [];
    const wods = await kv.mget(wodIds);
    
    return c.json({ wods: wods.filter(Boolean) });
  } catch (error) {
    console.log(`Error fetching WODs: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// WODs - Get all WODs with all results (for performance tracking)
app.get("/make-server-f46330d5/wods/results", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    // Get all WODs for user
    const wodIds = await kv.get(`user_wods:${user.id}`) || [];
    const wods = await kv.mget(wodIds);
    
    // For each WOD, get all its results
    const wodsWithResults = await Promise.all(
      wods.filter(Boolean).map(async (wod: any) => {
        const resultIds = await kv.get(`wod_results:${wod.id}`) || [];
        const results = await kv.mget(resultIds);
        return {
          ...wod,
          results: results.filter(Boolean).sort((a: any, b: any) => 
            new Date(b.date).getTime() - new Date(a.date).getTime()
          )
        };
      })
    );
    
    return c.json({ wods: wodsWithResults });
  } catch (error) {
    console.log(`Error fetching WODs with results: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// WODs - Get single WOD
app.get("/make-server-f46330d5/wods/:id", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const wodId = c.req.param('id');
    const wod = await kv.get(wodId);
    
    if (!wod || wod.user_id !== user.id) {
      return c.json({ error: 'WOD not found' }, 404);
    }

    return c.json({ wod });
  } catch (error) {
    console.log(`Error fetching WOD: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// WODs - Delete WOD
app.delete("/make-server-f46330d5/wods/:id", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const wodId = c.req.param('id');
    const wod = await kv.get(wodId);
    
    if (!wod || wod.user_id !== user.id) {
      return c.json({ error: 'WOD not found' }, 404);
    }

    // Delete the WOD
    await kv.del(wodId);
    
    // Remove from user's WOD list
    const userWods = await kv.get(`user_wods:${user.id}`) || [];
    const updatedWods = userWods.filter((id: string) => id !== wodId);
    await kv.set(`user_wods:${user.id}`, updatedWods);

    // Delete all results associated with this WOD
    const resultKeys = await kv.getByPrefix(`result:${wodId}:`);
    if (resultKeys && resultKeys.length > 0) {
      const resultIds = resultKeys.map((r: any) => r.id);
      await kv.mdel(resultIds);
    }

    return c.json({ success: true });
  } catch (error) {
    console.log(`Error deleting WOD: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// WODs - Update WOD
app.put("/make-server-f46330d5/wods/:id", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const wodId = c.req.param('id');
    const existingWod = await kv.get(wodId);
    
    if (!existingWod || existingWod.user_id !== user.id) {
      return c.json({ error: 'WOD not found' }, 404);
    }

    const updates = await c.req.json();
    
    const updatedWod = {
      ...existingWod,
      ...updates,
      id: wodId, // Preserve ID
      user_id: user.id, // Preserve user_id
      created_at: existingWod.created_at, // Preserve creation date
      updated_at: new Date().toISOString(),
    };

    await kv.set(wodId, updatedWod);
    
    return c.json({ wod: updatedWod });
  } catch (error) {
    console.log(`Error updating WOD: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Results - Get all results for a WOD
app.get("/make-server-f46330d5/wods/:wodId/results", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const wodId = c.req.param('wodId');
    const wod = await kv.get(wodId);
    
    if (!wod || wod.user_id !== user.id) {
      return c.json({ error: 'WOD not found' }, 404);
    }

    // Get all results for this WOD
    const resultIds = await kv.get(`wod_results:${wodId}`) || [];
    const results = await kv.mget(resultIds);
    
    // Sort by date (newest first)
    const sortedResults = results.filter(Boolean).sort((a: any, b: any) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    return c.json({ results: sortedResults });
  } catch (error) {
    console.log(`Error fetching results for WOD: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Results - Add result to WOD
app.post("/make-server-f46330d5/wods/:wodId/results", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const wodId = c.req.param('wodId');
    const wod = await kv.get(wodId);
    
    if (!wod || wod.user_id !== user.id) {
      return c.json({ error: 'WOD not found' }, 404);
    }

    const resultData = await c.req.json();
    const resultId = `result:${wodId}:${Date.now()}`;
    
    const result = {
      id: resultId,
      wod_id: wodId,
      user_id: user.id,
      ...resultData,
      created_at: new Date().toISOString(),
    };

    await kv.set(resultId, result);
    
    // Add to results list for this WOD
    const resultIds = await kv.get(`wod_results:${wodId}`) || [];
    resultIds.unshift(resultId); // Add to beginning (newest first)
    await kv.set(`wod_results:${wodId}`, resultIds);
    
    // Update WOD with latest result
    wod.latest_result = result;
    await kv.set(wodId, wod);

    return c.json({ result });
  } catch (error) {
    console.log(`Error adding result: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Movements - Get all movements (default + user custom)
app.get("/make-server-f46330d5/movements", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    let userId = null;
    
    // Try to get user if authenticated (optional for movements)
    if (accessToken) {
      const { data: { user } } = await supabase.auth.getUser(accessToken);
      userId = user?.id;
    }
    
    // Get default movements
    const defaultMovements = await kv.get('movements') || [];
    
    // Get user custom movements if authenticated
    let customMovements = [];
    if (userId) {
      const userMovementIds = await kv.get(`user_movements:${userId}`) || [];
      customMovements = await kv.mget(userMovementIds);
    }
    
    // Combine and return
    const allMovements = [...defaultMovements, ...customMovements.filter(Boolean)];
    return c.json({ movements: allMovements });
  } catch (error) {
    console.log(`Error fetching movements: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Movements - Create custom movement
app.post("/make-server-f46330d5/movements", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const movementData = await c.req.json();
    const movementId = `movement:${user.id}:${Date.now()}`;
    
    const movement = {
      id: movementId,
      user_id: user.id,
      custom: true,
      ...movementData,
      created_at: new Date().toISOString(),
    };

    await kv.set(movementId, movement);
    
    // Add to user's custom movements list
    const userMovements = await kv.get(`user_movements:${user.id}`) || [];
    userMovements.push(movementId);
    await kv.set(`user_movements:${user.id}`, userMovements);

    return c.json({ movement });
  } catch (error) {
    console.log(`Error creating custom movement: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Movements - Get single movement
app.get("/make-server-f46330d5/movements/:id", async (c) => {
  try {
    const movementId = c.req.param('id');
    const movement = await kv.get(`movement:${movementId}`);
    
    if (!movement) {
      return c.json({ error: 'Movement not found' }, 404);
    }

    return c.json({ movement });
  } catch (error) {
    console.log(`Error fetching movement: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Initialize seed data on first run
app.post("/make-server-f46330d5/seed", async (c) => {
  try {
    // Check if already seeded
    const existing = await kv.get('movements');
    if (existing && existing.length > 0) {
      return c.json({ message: 'Already seeded' });
    }

    // Seed movements (all 53 movements including new ones with images)
    const movements = [
      { id: '1', name: 'Air Squat', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Basic squat movement with no added weight.', tips: 'Keep chest up, knees tracking over toes, full depth.' },
      { id: '2', name: 'Push-up', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Upper body pressing movement.', tips: 'Maintain rigid plank position, elbows at 45 degrees.' },
      { id: '3', name: 'Pull-up', category: 'Gymnastics', equipment: 'Bar', description: 'Pulling movement from dead hang to chin over bar.', tips: 'Full extension at bottom, chin clears bar at top.' },
      { id: '4', name: 'Burpee', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Full body conditioning movement.', tips: 'Chest and thighs touch ground, jump and clap overhead.' },
      { id: '5', name: 'Box Jump', category: 'Gymnastics', equipment: 'Box', description: 'Jumping onto elevated surface.', tips: 'Full hip extension at top, step down safely.' },
      { id: '6', name: 'Thruster', category: 'Weightlifting', equipment: 'Barbell', description: 'Front squat directly into overhead press.', tips: 'Seamless transition from squat to press, bar travels straight.' },
      { id: '7', name: 'Deadlift', category: 'Weightlifting', equipment: 'Barbell', description: 'Hip hinge movement lifting bar from ground.', tips: 'Neutral spine, bar close to shins, full hip extension.' },
      { id: '8', name: 'Kettlebell Swing', category: 'Weightlifting', equipment: 'Kettlebell', description: 'Explosive hip hinge movement.', tips: 'Drive from hips, not arms. KB at eye level.' },
      { id: '9', name: 'Row', category: 'Cardio', equipment: 'Rower', description: 'Rowing for distance or calories.', tips: 'Legs, hips, then arms. Reverse on return.' },
      { id: '10', name: 'Run', category: 'Cardio', equipment: 'None', description: 'Running for distance or time.', tips: 'Maintain consistent pace, proper breathing.' },
      { id: '11', name: 'Sit-up', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Abdominal flexion movement.', tips: 'Shoulders touch ground, touch toes at top.' },
      { id: '12', name: 'Wall Ball', category: 'Weightlifting', equipment: 'Medicine Ball', description: 'Squat and throw ball to target.', tips: 'Full depth squat, explosive throw, catch in squat.' },
      { id: '13', name: 'Double Under', category: 'Cardio', equipment: 'Jump Rope', description: 'Jump rope where rope passes under feet twice per jump.', tips: 'Keep elbows close to body, quick wrist rotation, high jump.' },
      { id: '14', name: 'Toes-to-Bar', category: 'Gymnastics', equipment: 'Bar', description: 'Hanging from bar, bring toes to touch the bar.', tips: 'Hollow body position, kip with shoulders, control descent.' },
      { id: '15', name: 'Handstand Push-up', category: 'Gymnastics', equipment: 'Wall', description: 'Inverted push-up with feet against wall.', tips: 'Head touches ground, lock out at top, tight midline.' },
      { id: '16', name: 'Ring Dip', category: 'Gymnastics', equipment: 'Rings', description: 'Dip movement performed on gymnastics rings.', tips: 'Full depth, shoulders below elbows, lock out at top.' },
      { id: '17', name: 'Muscle-up', category: 'Gymnastics', equipment: 'Rings', description: 'Dynamic pull and transition to support position.', tips: 'Aggressive pull, fast turnover, strong push out.' },
      { id: '18', name: 'Pistol Squat', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Single-leg squat to full depth.', tips: 'Balance on one leg, full depth, drive through heel.' },
      { id: '19', name: 'Front Squat', category: 'Weightlifting', equipment: 'Barbell', description: 'Squat with bar in front rack position.', tips: 'Elbows high, upright torso, drive through heels.' },
      { id: '20', name: 'Back Squat', category: 'Weightlifting', equipment: 'Barbell', description: 'Squat with bar on upper back.', tips: 'Bar on traps, chest up, knees out, full depth.' },
      { id: '21', name: 'Overhead Squat', category: 'Weightlifting', equipment: 'Barbell', description: 'Squat with bar locked out overhead.', tips: 'Wide grip, active shoulders, vertical torso, depth.' },
      { id: '22', name: 'Clean', category: 'Weightlifting', equipment: 'Barbell', description: 'Lift bar from ground to front rack in one motion.', tips: 'Explosive hip extension, fast elbows, catch in squat.' },
      { id: '23', name: 'Snatch', category: 'Weightlifting', equipment: 'Barbell', description: 'Lift bar from ground to overhead in one motion.', tips: 'Wide grip, full extension, fast pull under, lock out.' },
      { id: '24', name: 'Clean & Jerk', category: 'Weightlifting', equipment: 'Barbell', description: 'Clean followed by overhead jerk.', tips: 'Solid clean, reset stance, dip and drive for jerk.' },
      { id: '25', name: 'Push Press', category: 'Weightlifting', equipment: 'Barbell', description: 'Press with leg drive assistance.', tips: 'Dip straight down, explosive drive, finish overhead.' },
      { id: '26', name: 'Push Jerk', category: 'Weightlifting', equipment: 'Barbell', description: 'Overhead press with split or squat catch.', tips: 'Dip and drive, press under the bar, lockout overhead.' },
      { id: '27', name: 'Bench Press', category: 'Weightlifting', equipment: 'Barbell', description: 'Horizontal pressing movement on bench.', tips: 'Bar to chest, elbows tucked, drive through floor.' },
      { id: '28', name: 'Assault Bike', category: 'Cardio', equipment: 'Bike', description: 'Air resistance bike for calories or distance.', tips: 'Push and pull with arms, strong leg drive, breathe.' },
      { id: '29', name: 'Ski Erg', category: 'Cardio', equipment: 'Ski Erg', description: 'Upper body pulling cardio machine.', tips: 'Core engaged, pull from hips, strong arm finish.' },
      { id: '30', name: 'Single Under', category: 'Cardio', equipment: 'Jump Rope', description: 'Jump rope with one pass per jump.', tips: 'Relaxed shoulders, wrist rotation, consistent rhythm.' },
      { id: '31', name: 'Knees-to-Elbows', category: 'Gymnastics', equipment: 'Bar', description: 'Hanging from bar, bring knees to elbows.', tips: 'Kip from shoulders, bring knees high, control swing.' },
      { id: '32', name: 'Rope Climb', category: 'Gymnastics', equipment: 'Rope', description: 'Climb rope to specified height.', tips: 'J-hook with feet, stand up, reach high with hands.' },
      { id: '33', name: 'Farmers Carry', category: 'Weightlifting', equipment: 'Dumbbells', description: 'Carry heavy objects for distance.', tips: 'Upright posture, tight core, even weight distribution.' },
      { id: '34', name: 'Turkish Get-up', category: 'Weightlifting', equipment: 'Kettlebell', description: 'Complex movement from lying to standing while holding weight overhead.', tips: 'Keep eyes on the kettlebell throughout. Move slowly with control. Perfect the movement before adding weight. Roll to elbow first, then to hand.', image: 'https://images.unsplash.com/photo-1706793986649-5c6516491489?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '35', name: 'Devil Press', category: 'Weightlifting', equipment: 'Dumbbells', description: 'Burpee with dumbbells followed by double dumbbell snatch.', tips: 'Land with dumbbells in hands. Explosive hip extension on snatch. Full lockout overhead. Control descent.', image: 'https://images.unsplash.com/photo-1666800657507-197ffd1a571d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '36', name: 'GHD Sit-up', category: 'Gymnastics', equipment: 'GHD', description: 'Full range sit-up on glute-ham developer.', tips: 'Touch ground at bottom, arms overhead. Full extension at top. Control eccentric. Build volume slowly to avoid rhabdo.', image: 'https://images.unsplash.com/photo-1520433597831-bd1c24892748?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '37', name: 'Chest-to-Bar Pull-up', category: 'Gymnastics', equipment: 'Bar', description: 'Pull-up where chest makes contact with bar.', tips: 'Strong kip, aggressive pull, lean back at top. Contact point is sternum to bar. Full extension at bottom.', image: 'https://images.unsplash.com/photo-1723366963873-e080e1f6fe86?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '38', name: 'Strict Pull-up', category: 'Gymnastics', equipment: 'Bar', description: 'Pull-up with no kipping or momentum.', tips: 'Dead hang start, no swing or kip. Pull with lats and arms only. Chin over bar at top. Slow controlled descent.', image: 'https://images.unsplash.com/photo-1741166984062-2c1d791d5557?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '39', name: 'Kipping Pull-up', category: 'Gymnastics', equipment: 'Bar', description: 'Pull-up using hip drive and momentum.', tips: 'Hollow and arch positions. Drive hips to bar. Pull when hips rise. Push away at top. Practice rhythm.', image: 'https://images.unsplash.com/photo-1643809525762-ce5f1cf6f5fb?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '40', name: 'Bar Muscle-up', category: 'Gymnastics', equipment: 'Bar', description: 'Explosive pull-up transitioning to dip above bar.', tips: 'Big kip, pull bar to hips. Aggressive sit-up motion. Fast transition. Strong press out. Keep bar close.', image: 'https://images.unsplash.com/photo-1593640852822-a44850096f9d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '41', name: 'Dumbbell Snatch', category: 'Weightlifting', equipment: 'Dumbbell', description: 'Single-arm snatch from ground to overhead.', tips: 'Explosive hip extension. Pull dumbbell high and close. Drop under quickly. Lock out overhead. Alternate arms or specify.', image: 'https://images.unsplash.com/photo-1619071601661-ec39ac006f86?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '42', name: 'Power Clean', category: 'Weightlifting', equipment: 'Barbell', description: 'Clean caught in partial squat instead of full depth.', tips: 'Explosive triple extension. Fast elbows. Catch above parallel. Stand to full extension. More weight than full clean.', image: 'https://images.unsplash.com/photo-1722710070534-e31f0290d8de?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '43', name: 'Power Snatch', category: 'Weightlifting', equipment: 'Barbell', description: 'Snatch caught in partial squat position.', tips: 'Wide grip, explosive pull. Catch above parallel. Active shoulders. Lock out overhead. Fast turnover.', image: 'https://images.unsplash.com/photo-1714051037909-1e585c47da7b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '44', name: 'Sumo Deadlift High Pull', category: 'Weightlifting', equipment: 'Barbell', description: 'Wide stance deadlift with high pull to chin.', tips: 'Wide stance, narrow grip. Pull bar high to chin. Elbows high and outside. Hip and shrug drive. Fast cycling.', image: 'https://images.unsplash.com/photo-1602152043142-1d25a6d56a38?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '45', name: 'V-up', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Simultaneous arm and leg raise to V position.', tips: 'Start flat on back. Lift arms and legs simultaneously. Touch toes at top. Keep legs straight. Control descent.', image: 'https://images.unsplash.com/photo-1724660577516-8ba77f32d152?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '46', name: 'Hollow Rock', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Rocking motion in hollow body position.', tips: 'Lower back pressed to ground. Arms overhead. Legs straight and low. Rock with small controlled movements. Engage core throughout.', image: 'https://images.unsplash.com/photo-1652762329540-dfb80723c652?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '47', name: 'Plank Hold', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Isometric hold in push-up position.', tips: 'Straight body from head to heels. Tight core and glutes. Neutral spine. Breathe normally. Eyes forward, not down.', image: 'https://images.unsplash.com/photo-1628420265482-ca8aa55b8996?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '48', name: 'L-sit', category: 'Gymnastics', equipment: 'Parallettes', description: 'Hold body with legs extended 90 degrees while supporting on hands.', tips: 'Shoulders depressed, arms locked. Legs parallel to ground. Point toes. Press down hard. Tight core. Scale with knees bent.', image: 'https://images.unsplash.com/photo-1701826510552-aadcfa841065?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '49', name: 'Strict Press', category: 'Weightlifting', equipment: 'Barbell', description: 'Overhead press with no leg drive.', tips: 'Bar on shoulders, grip outside shoulders. Press straight up. No hip drive. Lock out overhead. Bar path over mid-foot.', image: 'https://images.unsplash.com/photo-1682531024627-ac05633c360b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '50', name: 'Dumbbell Thruster', category: 'Weightlifting', equipment: 'Dumbbells', description: 'Front squat to overhead press with dumbbells.', tips: 'Dumbbells at shoulders. Full depth squat. Explosive drive. Press overhead. Alternate or sync arms. Control descent.', image: 'https://images.unsplash.com/photo-1597011872259-48fb0a53ffd2?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '51', name: 'Walking Lunge', category: 'Gymnastics', equipment: 'Bodyweight', description: 'Alternating lunges moving forward.', tips: 'Back knee touches ground. Front knee behind toes. Upright torso. Step through with control. Even stride length. Can add weight.', image: 'https://images.unsplash.com/photo-1668338857295-7b10bcea47b1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '52', name: 'Hang Clean', category: 'Weightlifting', equipment: 'Barbell', description: 'Clean starting from hang position above knee.', tips: 'Start at mid-thigh. Explosive hip extension. Fast elbows. Catch in squat. Stand fully. Good for developing timing.', image: 'https://images.unsplash.com/photo-1700295490785-99da32869187?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
      { id: '53', name: 'Hang Snatch', category: 'Weightlifting', equipment: 'Barbell', description: 'Snatch starting from hang position.', tips: 'Wide grip, start above knee. Explosive pull. Drop under fast. Overhead lockout. Stand to full extension. Builds power and speed.', image: 'https://images.unsplash.com/photo-1662572995219-4d68a9fc8640?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080' },
    ];

    for (const movement of movements) {
      await kv.set(`movement:${movement.id}`, movement);
    }
    await kv.set('movements', movements);

    return c.json({ message: 'Seeded successfully', count: movements.length });
  } catch (error) {
    console.log(`Error seeding data: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// Stats - Get user stats
app.get("/make-server-f46330d5/stats", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const wodIds = await kv.get(`user_wods:${user.id}`) || [];
    const totalWods = wodIds.length;
    
    // Count PRs (for demo, just count strength WODs)
    const wods = await kv.mget(wodIds);
    const prs = wods.filter(w => w && w.type === 'STRENGTH').length;
    
    // Calculate streak (simplified for demo)
    const streak = totalWods > 0 ? Math.min(totalWods, 7) : 0;

    return c.json({ 
      stats: { 
        totalWods, 
        prs, 
        streak 
      } 
    });
  } catch (error) {
    console.log(`Error fetching stats: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

// AI - Parse WOD from text using OpenAI
app.post("/make-server-f46330d5/ai/parse-wod", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const { text } = await c.req.json();
    
    if (!text || !text.trim()) {
      return c.json({ error: 'Text is required' }, 400);
    }

    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openaiApiKey) {
      return c.json({ error: 'OpenAI API key not configured' }, 500);
    }

    // Call OpenAI API
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${openaiApiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: `You are a CrossFit WOD parser. Parse the provided workout text and return a structured JSON object.

Return ONLY valid JSON with this exact structure:
{
  "type": "AMRAP" | "FOR_TIME" | "EMOM" | "STRENGTH",
  "title": "string (optional, extract if mentioned)",
  "rounds": number (optional, if specified like "4 rounds"),
  "time_limit": number (optional, in minutes for AMRAP),
  "notes": "string (optional, any additional info)",
  "movements": [
    {
      "name": "string (exact movement name)",
      "category": "Weightlifting" | "Gymnastics" | "Cardio",
      "isMax": boolean (true if max reps/distance/cal),
      "reps": number (optional),
      "load": number (optional),
      "load_unit": "lb" | "kg" | "in" (inches for box jump height, default lb),
      "cardio_type": "distance" | "calories" (required for cardio - choose ONE, not both),
      "distance": number (optional, ONLY if cardio_type is distance),
      "distance_unit": "m" | "mi" (default m, no km),
      "calories": number (optional, ONLY if cardio_type is calories)
    }
  ]
}

Common CrossFit movements and their categories:
- Weightlifting: Deadlift, Squat, Clean, Snatch, Jerk, Press, Thruster, Wall Ball
- Gymnastics: Pull-up, Push-up, Ring Dip, Handstand Push-up, Muscle-up, Toes-to-Bar, Pistol, Burpee
- Cardio: Row, Run, Bike, Assault Bike, Ski Erg, Jump Rope, Double Under, Box Jump

IMPORTANT for Cardio movements:
- Set cardio_type to "distance" for distance-based (e.g., "400m Run" -> cardio_type: "distance", distance: 400, distance_unit: "m")
- Set cardio_type to "calories" for calorie-based (e.g., "15 Cal Row" -> cardio_type: "calories", calories: 15)
- NEVER include both distance and calories in the same movement
- Use "Box Jump" for box jumps and set load_unit to "in" for the box height.
For "Rx" or "Scaled" info, put in notes.
If time is mentioned (like "20 min AMRAP"), extract it to time_limit.`
          },
          {
            role: 'user',
            content: text
          }
        ],
        temperature: 0.3,
        response_format: { type: "json_object" }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.log(`OpenAI API error: ${response.status} - ${errorText}`);
      return c.json({ error: 'Failed to parse workout with AI' }, 500);
    }

    const data = await response.json();
    const parsedWod = JSON.parse(data.choices[0].message.content);

    return c.json({ wod: parsedWod });
  } catch (error) {
    console.log(`Error in AI parse WOD: ${error}`);
    return c.json({ error: String(error) }, 500);
  }
});

Deno.serve(app.fetch);
