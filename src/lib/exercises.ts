// FORGE FITNESS — exercise library data (static content, no DB).
// Standard gym programming written for members: pick 2–4 exercises per
// muscle per session, progress the weight or reps over time, and ask a
// FORGE trainer to check your form on anything new.

export type Equipment = "Barbell" | "Dumbbell" | "Machine" | "Cable" | "Bodyweight";
export type Difficulty = "Beginner" | "Intermediate" | "Advanced";

export interface Exercise {
  name: string;
  demo: string; // animated SVG demo pattern key (see ExerciseDemo)
  variant?: string; // small variation of the demo pattern
  equipment: Equipment;
  difficulty: Difficulty;
  target: string; // part of the muscle it emphasises
  setsReps: string;
  tips: string; // 1–2 short form cues
  best?: boolean; // "best overall" pick for the muscle
}

export interface MuscleGroup {
  id: string;
  name: string;
  blurb: string;
  exercises: Exercise[];
}

export const MUSCLE_GROUPS: MuscleGroup[] = [
  {
    id: "chest",
    name: "Chest",
    blurb: "Pressing builds the chest. One heavy press, one incline press and one fly movement cover the whole muscle.",
    exercises: [
      { name: "Barbell Bench Press", demo: "bench-press", variant: "flat", equipment: "Barbell", difficulty: "Intermediate", target: "Whole chest, front delts, triceps", setsReps: "4 × 5–8", tips: "Shoulder blades pinched into the bench, feet planted. Lower the bar to mid-chest under control, then press up and slightly back.", best: true },
      { name: "Incline Dumbbell Press", demo: "bench-press", variant: "incline", equipment: "Dumbbell", difficulty: "Beginner", target: "Upper chest", setsReps: "3–4 × 8–12", tips: "Bench at 30–45°. Keep wrists stacked over elbows and stop the dumbbells just above chest level.", best: true },
      { name: "Machine Chest Press", demo: "seated-press", equipment: "Machine", difficulty: "Beginner", target: "Whole chest", setsReps: "3 × 10–15", tips: "Set the seat so handles line up with mid-chest. Great for pushing close to failure safely.", best: true },
      { name: "Cable Fly", demo: "fly", equipment: "Cable", difficulty: "Beginner", target: "Chest stretch and squeeze", setsReps: "3 × 12–15", tips: "Slight bend in the elbows that never changes. Think of hugging a big tree, not pressing." },
      { name: "Push-Up", demo: "push-up", equipment: "Bodyweight", difficulty: "Beginner", target: "Chest, triceps, core", setsReps: "3 × 10–20", tips: "Body in one straight line, chest to a fist-height from the floor. Elevate hands to make it easier, feet to make it harder." },
      { name: "Dips (Chest)", demo: "dip", equipment: "Bodyweight", difficulty: "Advanced", target: "Lower chest, triceps", setsReps: "3 × 8–12", tips: "Lean the torso forward and let elbows travel slightly out. Stop if shoulders pinch; add weight only when bodyweight is easy." },
    ],
  },
  {
    id: "back",
    name: "Back",
    blurb: "Rows build thickness, pull-downs and pull-ups build width. Train both directions every week.",
    exercises: [
      { name: "Lat Pulldown", demo: "pulldown", equipment: "Cable", difficulty: "Beginner", target: "Lats (width)", setsReps: "4 × 8–12", tips: "Chest up, pull the bar to your upper chest and drive elbows down to your ribs. Control the way up — full stretch at the top.", best: true },
      { name: "Barbell Bent-Over Row", demo: "bent-row", equipment: "Barbell", difficulty: "Intermediate", target: "Mid-back thickness, lats", setsReps: "4 × 6–10", tips: "Hinge to about 45°, flat back, row the bar into your stomach. No bouncing — if your torso rises, the weight is too heavy.", best: true },
      { name: "Seated Cable Row", demo: "seated-row", equipment: "Cable", difficulty: "Beginner", target: "Mid-back, rear delts", setsReps: "3 × 10–12", tips: "Sit tall, pull to your navel and squeeze shoulder blades together for a second. Don't rock from the hips.", best: true },
      { name: "Pull-Up", demo: "pull-up", equipment: "Bodyweight", difficulty: "Advanced", target: "Lats, biceps", setsReps: "4 × 5–10", tips: "Full hang at the bottom, chin over the bar at the top. Use the assisted machine or a band until you can do clean reps." },
      { name: "One-Arm Dumbbell Row", demo: "one-arm-row", equipment: "Dumbbell", difficulty: "Beginner", target: "Lats, mid-back (one side at a time)", setsReps: "3 × 10–12 each side", tips: "Knee and hand on the bench, flat back. Row the dumbbell to your hip, not your chest." },
      { name: "Chest-Supported Row", demo: "chest-row", equipment: "Machine", difficulty: "Beginner", target: "Upper and mid-back", setsReps: "3 × 10–15", tips: "Chest glued to the pad removes lower-back strain, so you can push hard. Squeeze, then stretch fully." },
    ],
  },
  {
    id: "shoulders",
    name: "Shoulders",
    blurb: "Press for size, lateral raises for width, rear-delt work for balance and healthy shoulders.",
    exercises: [
      { name: "Overhead Press", demo: "overhead-press", variant: "bar", equipment: "Barbell", difficulty: "Intermediate", target: "Whole shoulder, triceps", setsReps: "4 × 5–8", tips: "Glutes and abs braced, bar travels in a straight line past your face. Lock out overhead with biceps by your ears.", best: true },
      { name: "Dumbbell Shoulder Press", demo: "overhead-press", variant: "dumbbell", equipment: "Dumbbell", difficulty: "Beginner", target: "Front and side delts", setsReps: "3–4 × 8–12", tips: "Start with dumbbells at ear height, press until arms are nearly straight. Keep ribs down — don't arch your back.", best: true },
      { name: "Lateral Raise", demo: "lateral-raise", variant: "dumbbell", equipment: "Dumbbell", difficulty: "Beginner", target: "Side delts (width)", setsReps: "4 × 12–20", tips: "Lead with your elbows, raise to shoulder height only. Light weight, strict form beats heavy swinging.", best: true },
      { name: "Cable Lateral Raise", demo: "lateral-raise", variant: "cable", equipment: "Cable", difficulty: "Intermediate", target: "Side delts", setsReps: "3 × 12–15 each side", tips: "Cable behind your back keeps tension through the whole rep. Slight lean away from the stack helps." },
      { name: "Reverse Pec Deck", demo: "rear-fly", equipment: "Machine", difficulty: "Beginner", target: "Rear delts, upper back", setsReps: "3 × 12–15", tips: "Chest on the pad, arms nearly straight, open wide and squeeze the back of the shoulders." },
      { name: "Face Pull", demo: "face-pull", equipment: "Cable", difficulty: "Beginner", target: "Rear delts, rotator cuff", setsReps: "3 × 15–20", tips: "Rope to forehead height, elbows high, finish with hands beside your ears. Excellent for shoulder health." },
    ],
  },
  {
    id: "biceps",
    name: "Biceps",
    blurb: "Curls are simple: full stretch at the bottom, hard squeeze at the top, no swinging from the hips.",
    exercises: [
      { name: "Barbell Curl", demo: "curl", variant: "barbell", equipment: "Barbell", difficulty: "Beginner", target: "Whole biceps", setsReps: "3–4 × 8–12", tips: "Elbows pinned to your sides, curl without leaning back. Lower slowly for a full 2–3 seconds.", best: true },
      { name: "Incline Dumbbell Curl", demo: "curl", variant: "incline", equipment: "Dumbbell", difficulty: "Intermediate", target: "Long head (peak)", setsReps: "3 × 10–12", tips: "Bench at 45–60°, arms hang behind your body for a deep stretch. Keep shoulders back the whole set.", best: true },
      { name: "Cable Curl", demo: "curl", variant: "cable", equipment: "Cable", difficulty: "Beginner", target: "Whole biceps, constant tension", setsReps: "3 × 12–15", tips: "Step back from the stack so tension never drops. Squeeze hard at the top for a second.", best: true },
      { name: "Hammer Curl", demo: "curl", variant: "hammer", equipment: "Dumbbell", difficulty: "Beginner", target: "Brachialis and forearms (arm thickness)", setsReps: "3 × 10–12", tips: "Neutral grip, thumbs up. Curl across slightly toward the opposite shoulder." },
      { name: "Preacher Curl", demo: "preacher-curl", equipment: "Machine", difficulty: "Beginner", target: "Short head, strict form", setsReps: "3 × 10–15", tips: "Upper arms flat on the pad — no cheating possible. Don't fully lock out under load at the bottom." },
      { name: "Chin-Up", demo: "pull-up", variant: "chin", equipment: "Bodyweight", difficulty: "Advanced", target: "Biceps and lats", setsReps: "3 × 6–10", tips: "Underhand grip, shoulder width. Pull your chest to the bar and lower to a full hang." },
    ],
  },
  {
    id: "triceps",
    name: "Triceps",
    blurb: "Triceps are two-thirds of your arm. Train them with arms overhead (long head) and arms down (lateral head).",
    exercises: [
      { name: "Cable Pushdown", demo: "pushdown", variant: "bar", equipment: "Cable", difficulty: "Beginner", target: "Lateral head", setsReps: "3–4 × 10–15", tips: "Elbows locked to your ribs, push until arms are fully straight. Only the forearms move.", best: true },
      { name: "Overhead Cable Extension", demo: "overhead-ext", equipment: "Cable", difficulty: "Beginner", target: "Long head (biggest part)", setsReps: "3 × 10–15", tips: "Face away from the stack, elbows by your ears. Feel the stretch behind your head, then extend fully.", best: true },
      { name: "Close-Grip Bench Press", demo: "bench-press", variant: "close", equipment: "Barbell", difficulty: "Intermediate", target: "Whole triceps, chest", setsReps: "4 × 6–10", tips: "Hands just inside shoulder width, elbows tucked about 45°. Lower to lower chest.", best: true },
      { name: "Skull Crusher", demo: "skull-crusher", equipment: "Barbell", difficulty: "Intermediate", target: "Long and lateral heads", setsReps: "3 × 8–12", tips: "Lower the bar behind your head, not to your forehead, for a bigger stretch. Keep elbows pointing up." },
      { name: "Bench Dip", demo: "bench-dip", equipment: "Bodyweight", difficulty: "Beginner", target: "Triceps, front delts", setsReps: "3 × 10–15", tips: "Hands on the bench edge, hips close to the bench. Bend elbows to about 90°, press through palms." },
      { name: "Single-Arm Cable Pushdown", demo: "pushdown", variant: "single", equipment: "Cable", difficulty: "Intermediate", target: "Lateral head, fixes imbalances", setsReps: "3 × 12–15 each side", tips: "No handle — grip the cable ball. Full lockout and a hard squeeze on every rep." },
    ],
  },
  {
    id: "legs",
    name: "Legs (Quads)",
    blurb: "Squat patterns build the quads. Knees travel over toes, heels stay down, depth you can control.",
    exercises: [
      { name: "Barbell Back Squat", demo: "squat", equipment: "Barbell", difficulty: "Intermediate", target: "Quads, glutes, whole body", setsReps: "4 × 5–8", tips: "Brace like you're about to be punched, sit between your heels to at least parallel. Ask a trainer to check your form first.", best: true },
      { name: "Leg Press", demo: "leg-press", equipment: "Machine", difficulty: "Beginner", target: "Quads, glutes", setsReps: "3–4 × 10–15", tips: "Feet shoulder-width, lower until thighs near your chest without your lower back rounding off the pad. Never lock knees hard.", best: true },
      { name: "Hack Squat", demo: "hack-squat", equipment: "Machine", difficulty: "Intermediate", target: "Quads (deep knee bend)", setsReps: "3 × 8–12", tips: "Feet low on the platform for more quad. Control the descent — the bottom stretch is where growth happens.", best: true },
      { name: "Leg Extension", demo: "leg-extension", equipment: "Machine", difficulty: "Beginner", target: "Quads isolation", setsReps: "3 × 12–15", tips: "Pad just above your ankles, squeeze the quads hard at the top for a second. Perfect finisher." },
      { name: "Walking Lunge", demo: "lunge", equipment: "Dumbbell", difficulty: "Intermediate", target: "Quads, glutes, balance", setsReps: "3 × 10 each leg", tips: "Long step, torso tall, front knee tracks over toes. Push through the front heel to stand." },
      { name: "Bulgarian Split Squat", demo: "split-squat", equipment: "Dumbbell", difficulty: "Advanced", target: "Quads and glutes, one leg at a time", setsReps: "3 × 8–10 each leg", tips: "Rear foot on a bench, most weight on the front leg. Brutal but one of the best leg builders there is." },
    ],
  },
  {
    id: "hamstrings-glutes",
    name: "Hamstrings & Glutes",
    blurb: "Hinge movements (hips back) build the back of the legs. Feel the stretch, keep a flat back.",
    exercises: [
      { name: "Romanian Deadlift", demo: "hinge", equipment: "Barbell", difficulty: "Intermediate", target: "Hamstrings, glutes", setsReps: "4 × 6–10", tips: "Push hips back like closing a car door, bar slides down your thighs. Stop when hips can't go further — flat back always.", best: true },
      { name: "Hip Thrust", demo: "hip-thrust", equipment: "Barbell", difficulty: "Intermediate", target: "Glutes", setsReps: "4 × 8–12", tips: "Upper back on a bench, chin tucked, squeeze glutes hard at the top with shins vertical.", best: true },
      { name: "Lying Leg Curl", demo: "lying-curl", equipment: "Machine", difficulty: "Beginner", target: "Hamstrings isolation", setsReps: "3 × 10–15", tips: "Hips pressed into the pad, curl heels to glutes and lower slowly. No bouncing at the bottom.", best: true },
      { name: "Seated Leg Curl", demo: "seated-curl", equipment: "Machine", difficulty: "Beginner", target: "Hamstrings (stretched position)", setsReps: "3 × 10–15", tips: "Lean slightly forward for a deeper stretch. Control the return — that's half the exercise." },
      { name: "Glute Kickback", demo: "kickback", equipment: "Cable", difficulty: "Beginner", target: "Glutes", setsReps: "3 × 12–15 each side", tips: "Hinge slightly, kick back and up without arching your lower back. Squeeze for a second at the top." },
      { name: "Conventional Deadlift", demo: "deadlift", equipment: "Barbell", difficulty: "Advanced", target: "Glutes, hamstrings, whole back", setsReps: "3–4 × 3–6", tips: "Bar over mid-foot, chest up, push the floor away. Heavy and technical — learn it with a trainer first." },
    ],
  },
  {
    id: "calves",
    name: "Calves",
    blurb: "Calves respond to full range and pauses. Deep stretch at the bottom, hard squeeze at the top, no bouncing.",
    exercises: [
      { name: "Standing Calf Raise", demo: "calf-raise", variant: "standing", equipment: "Machine", difficulty: "Beginner", target: "Gastrocnemius (upper calf)", setsReps: "4 × 10–15", tips: "Pause 2 seconds in the deep stretch, rise as high as possible. Straight knees target the big calf muscle.", best: true },
      { name: "Seated Calf Raise", demo: "calf-raise", variant: "seated", equipment: "Machine", difficulty: "Beginner", target: "Soleus (lower calf)", setsReps: "4 × 12–20", tips: "Bent knees shift work to the soleus. Slow reps with a pause at both ends.", best: true },
      { name: "Leg Press Calf Raise", demo: "calf-press", equipment: "Machine", difficulty: "Beginner", target: "Whole calf, heavy loading", setsReps: "3 × 12–15", tips: "Balls of your feet on the platform edge, safety stops set. Full stretch, full squeeze.", best: true },
      { name: "Single-Leg Calf Raise", demo: "calf-raise", variant: "single", equipment: "Bodyweight", difficulty: "Intermediate", target: "Calf strength and balance", setsReps: "3 × 10–15 each side", tips: "On a step edge holding a dumbbell. Use a wall for balance only, not to pull yourself up." },
      { name: "Donkey Calf Raise", demo: "calf-raise", variant: "donkey", equipment: "Machine", difficulty: "Intermediate", target: "Gastrocnemius stretch", setsReps: "3 × 12–15", tips: "Hips hinged back gives an extra-deep stretch. Keep the movement slow and controlled." },
    ],
  },
  {
    id: "abs-core",
    name: "Abs & Core",
    blurb: "Abs are built in the gym and revealed in the kitchen. Train them like any muscle — with resistance and progression.",
    exercises: [
      { name: "Cable Crunch", demo: "cable-crunch", equipment: "Cable", difficulty: "Beginner", target: "Upper and lower abs", setsReps: "3–4 × 10–15", tips: "Kneel, rope behind your head, curl your ribs toward your pelvis. Hips stay still — your spine does the moving.", best: true },
      { name: "Hanging Leg Raise", demo: "leg-raise", equipment: "Bodyweight", difficulty: "Intermediate", target: "Lower abs, hip flexors", setsReps: "3 × 8–15", tips: "No swinging. Curl your pelvis up at the top; bent knees make it easier, straight legs harder.", best: true },
      { name: "Plank", demo: "plank", equipment: "Bodyweight", difficulty: "Beginner", target: "Deep core, stability", setsReps: "3 × 30–60 sec", tips: "Elbows under shoulders, glutes squeezed, body one straight line. Stop the set when your hips sag.", best: true },
      { name: "Decline Sit-Up", demo: "sit-up", equipment: "Bodyweight", difficulty: "Intermediate", target: "Abs, hip flexors", setsReps: "3 × 10–15", tips: "Curl up one vertebra at a time instead of yanking with your neck. Hold a plate to progress." },
      { name: "Russian Twist", demo: "twist", equipment: "Dumbbell", difficulty: "Beginner", target: "Obliques", setsReps: "3 × 12 each side", tips: "Chest tall, rotate your whole torso — not just your arms. Move slowly, feet down to make it easier." },
      { name: "Ab Wheel Rollout", demo: "rollout", equipment: "Bodyweight", difficulty: "Advanced", target: "Whole core", setsReps: "3 × 6–10", tips: "Tuck your pelvis, roll out only as far as you can keep a flat back. Start from your knees." },
    ],
  },
  {
    id: "forearms",
    name: "Forearms",
    blurb: "Strong forearms mean a stronger grip on every lift — and bigger arms. Train flexors, extensors and grip.",
    exercises: [
      { name: "Wrist Curl", demo: "wrist-curl", variant: "flex", equipment: "Barbell", difficulty: "Beginner", target: "Forearm flexors (underside)", setsReps: "3 × 12–20", tips: "Forearms on a bench, wrists just past the edge. Let the bar roll to your fingertips, then curl it up.", best: true },
      { name: "Reverse Curl", demo: "curl", variant: "reverse", equipment: "Barbell", difficulty: "Beginner", target: "Brachioradialis, extensors", setsReps: "3 × 10–12", tips: "Overhand grip, elbows pinned. Expect to use much less weight than a normal curl.", best: true },
      { name: "Farmer's Carry", demo: "carry", equipment: "Dumbbell", difficulty: "Beginner", target: "Grip, traps, whole body", setsReps: "3 × 30–45 sec", tips: "Heaviest dumbbells you can hold, shoulders back, walk tall with short quick steps.", best: true },
      { name: "Reverse Wrist Curl", demo: "wrist-curl", variant: "reverse", equipment: "Dumbbell", difficulty: "Beginner", target: "Forearm extensors (top side)", setsReps: "3 × 12–15", tips: "Palms down, lift the backs of your hands up. Light weight — these muscles are small." },
      { name: "Dead Hang", demo: "dead-hang", equipment: "Bodyweight", difficulty: "Beginner", target: "Grip strength, shoulder health", setsReps: "3 × 20–45 sec", tips: "Hang from a pull-up bar with straight arms. Builds the grip for deadlifts and pull-ups." },
    ],
  },
];

export const EQUIPMENT_FILTERS: Array<"All" | Equipment> = [
  "All", "Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight",
];
