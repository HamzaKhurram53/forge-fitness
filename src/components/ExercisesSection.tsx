import ExerciseLibrary from "@/components/ExerciseLibrary";
import NutritionCalculator from "@/components/NutritionCalculator";

// Shared exercise library + nutrition calculator section. Rendered on the
// homepage (id="exercises") and on the standalone /exercises page — same
// components and data, no duplication.
export default function ExercisesSection() {
  return (
    <section id="exercises" style={{ paddingTop: 64 }} aria-label="Exercises and nutrition">
      <p className="eyebrow">Train smarter</p>
      <h2 style={{ fontSize: 36 }}>Exercises for every muscle</h2>
      <p className="muted" style={{ maxWidth: 760 }}>
        Pick a muscle, choose 2–4 exercises for your session, and start with the ones
        marked <strong>Best overall</strong>. Warm up for 5 minutes plus a light set or
        two before your first exercise. Progress by adding a little weight or an extra
        rep each week (progressive overload), and give each muscle at least a day of
        rest before training it again.
      </p>

      <ExerciseLibrary />

      <h3 style={{ fontSize: 28, marginTop: 48 }}>How much should you eat?</h3>
      <p className="muted" style={{ maxWidth: 760 }}>
        Your protein, carbs and fats depend on your body weight, height, age and how
        active you are. Enter your details and get daily targets for your goal —
        losing fat, maintaining, or building muscle.
      </p>
      <NutritionCalculator />

      <p className="muted small" style={{ marginTop: 20, maxWidth: 760 }}>
        General fitness information only — not medical or dietitian advice. Stop any
        exercise that causes sharp pain, and ask a FORGE trainer to check your form
        before going heavy. If you have a medical condition, talk to your doctor
        before changing your training or diet.
      </p>
    </section>
  );
}
