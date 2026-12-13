"use client";

import { useMemo, useState } from "react";

// Nutrition calculator — Mifflin-St Jeor BMR × activity multiplier.
// Estimates for general guidance only, not medical or dietitian advice.

type Sex = "male" | "female";
type Goal = "lose" | "maintain" | "gain";

const ACTIVITY: Array<{ id: string; label: string; mult: number }> = [
  { id: "sedentary", label: "Sedentary — desk job, little exercise", mult: 1.2 },
  { id: "light", label: "Light — training 1–3 days/week", mult: 1.375 },
  { id: "moderate", label: "Moderate — training 3–5 days/week", mult: 1.55 },
  { id: "active", label: "Active — training 6–7 days/week", mult: 1.725 },
  { id: "very", label: "Very active — hard training + physical job", mult: 1.9 },
];

const GOALS: Array<{ id: Goal; label: string; delta: number }> = [
  { id: "lose", label: "Lose fat", delta: -500 },
  { id: "maintain", label: "Maintain", delta: 0 },
  { id: "gain", label: "Build muscle", delta: 300 },
];

const num = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : NaN;
};
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export default function NutritionCalculator() {
  const [sex, setSex] = useState<Sex>("male");
  const [weight, setWeight] = useState("80");
  const [height, setHeight] = useState("175");
  const [age, setAge] = useState("25");
  const [activityId, setActivityId] = useState("moderate");
  const [goal, setGoal] = useState<Goal>("maintain");

  const result = useMemo(() => {
    const w = num(weight), h = num(height), a = num(age);
    if (!(w >= 30 && w <= 300) || !(h >= 100 && h <= 250) || !(a >= 10 && a <= 100)) {
      return null;
    }
    const activity = ACTIVITY.find((x) => x.id === activityId) ?? ACTIVITY[2];
    const goalDef = GOALS.find((g) => g.id === goal) ?? GOALS[1];

    // Mifflin-St Jeor
    const bmr = 10 * w + 6.25 * h - 5 * a + (sex === "male" ? 5 : -161);
    const tdee = bmr * activity.mult;

    // Target calories with a sane floor so a deficit never goes extreme.
    const floor = sex === "male" ? 1500 : 1200;
    const rawTarget = tdee + goalDef.delta;
    const target = Math.max(rawTarget, floor);
    const clamped = target > rawTarget;

    // Macros: protein by goal, fats fixed per kg, carbs fill the rest.
    const proteinPerKg = goal === "maintain" ? 1.8 : 2.0;
    const proteinG = proteinPerKg * w;
    const fatPerKg = 0.8;
    const fatG = fatPerKg * w;
    const carbKcal = Math.max(target - proteinG * 4 - fatG * 9, 0);
    const carbG = carbKcal / 4;

    const bmi = w / Math.pow(h / 100, 2);
    const bmiCat =
      bmi < 18.5 ? "Underweight" : bmi < 25 ? "Healthy" : bmi < 30 ? "Overweight" : "Obese";

    return {
      bmr, tdee, target, clamped, floor,
      proteinPerKg, proteinG, fatPerKg, fatG, carbG,
      proteinPct: (proteinG * 4 * 100) / target,
      fatPct: (fatG * 9 * 100) / target,
      carbPct: (carbKcal * 100) / target,
      waterL: (35 * w) / 1000,
      bmi, bmiCat,
    };
  }, [sex, weight, height, age, activityId, goal]);

  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3>Your details</h3>

        <label id="calc-sex-label">Sex</label>
        <div className="ex-seg" role="group" aria-labelledby="calc-sex-label">
          {(["male", "female"] as Sex[]).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sex === s}
              className={`ex-seg-btn${sex === s ? " on" : ""}`}
              onClick={() => setSex(s)}
            >
              {s === "male" ? "Male" : "Female"}
            </button>
          ))}
        </div>

        <div className="calc-fields">
          <div>
            <label htmlFor="calc-weight">Weight (kg)</label>
            <input id="calc-weight" type="number" inputMode="decimal" min={30} max={300}
              value={weight} onChange={(e) => setWeight(e.target.value)} />
          </div>
          <div>
            <label htmlFor="calc-height">Height (cm)</label>
            <input id="calc-height" type="number" inputMode="decimal" min={100} max={250}
              value={height} onChange={(e) => setHeight(e.target.value)} />
          </div>
          <div>
            <label htmlFor="calc-age">Age</label>
            <input id="calc-age" type="number" inputMode="numeric" min={10} max={100}
              value={age} onChange={(e) => setAge(e.target.value)} />
          </div>
        </div>

        <label htmlFor="calc-activity">Activity level</label>
        <select id="calc-activity" value={activityId} onChange={(e) => setActivityId(e.target.value)}>
          {ACTIVITY.map((a) => (
            <option key={a.id} value={a.id}>{a.label}</option>
          ))}
        </select>

        <label id="calc-goal-label">Goal</label>
        <div className="ex-seg" role="group" aria-labelledby="calc-goal-label">
          {GOALS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={goal === g.id}
              className={`ex-seg-btn${goal === g.id ? " on" : ""}`}
              onClick={() => setGoal(g.id)}
            >
              {g.label}
            </button>
          ))}
        </div>

        <p className="muted small" style={{ marginBottom: 0 }}>
          Based on the Mifflin-St Jeor equation. Fat loss uses about 500 kcal under
          maintenance, muscle gain about 300 kcal over. Protein is set at{" "}
          {goal === "maintain" ? "1.8" : "2.0"} g per kg of body weight, fats at 0.8 g/kg,
          and carbs fill the remaining calories.
        </p>
      </div>

      <div>
        {result === null ? (
          <div className="card">
            <h3>Your daily targets</h3>
            <p className="muted" style={{ margin: 0 }}>
              Enter a weight (30–300 kg), height (100–250 cm) and age (10–100) to see
              your calories and macros.
            </p>
          </div>
        ) : (
          <>
            <div className="card calc-target">
              <p className="eyebrow" style={{ margin: 0 }}>Eat about</p>
              <p className="calc-kcal">{fmt(result.target)} <small>kcal / day</small></p>
              <p className="muted small" style={{ margin: 0 }}>
                Maintenance is {fmt(result.tdee)} kcal · BMR {fmt(result.bmr)} kcal
                {result.clamped &&
                  ` · target held at a safe minimum of ${fmt(result.floor)} kcal — a bigger deficit is not recommended`}
              </p>
            </div>

            <div className="grid g3" style={{ marginTop: 16 }}>
              <div className="card calc-macro">
                <p className="eyebrow" style={{ margin: 0 }}>Protein</p>
                <p className="stat">{fmt(result.proteinG)}g</p>
                <p className="muted small" style={{ margin: 0 }}>
                  {Math.round(result.proteinPct)}% of calories · {result.proteinPerKg.toFixed(1)} g/kg
                </p>
              </div>
              <div className="card calc-macro">
                <p className="eyebrow" style={{ margin: 0 }}>Carbs</p>
                <p className="stat">{fmt(result.carbG)}g</p>
                <p className="muted small" style={{ margin: 0 }}>
                  {Math.round(result.carbPct)}% of calories · fuel for training
                </p>
              </div>
              <div className="card calc-macro">
                <p className="eyebrow" style={{ margin: 0 }}>Fats</p>
                <p className="stat">{fmt(result.fatG)}g</p>
                <p className="muted small" style={{ margin: 0 }}>
                  {Math.round(result.fatPct)}% of calories · {result.fatPerKg.toFixed(1)} g/kg
                </p>
              </div>
            </div>

            <div className="card" style={{ marginTop: 16 }}>
              <div className="row" style={{ gap: 32 }}>
                <div>
                  <div className="stat">{result.waterL.toFixed(1)} L</div>
                  <p className="muted small" style={{ margin: 0 }}>water per day (~35 ml/kg)</p>
                </div>
                <div>
                  <div className="stat">{result.bmi.toFixed(1)}</div>
                  <p className="muted small" style={{ margin: 0 }}>BMI · {result.bmiCat}</p>
                </div>
              </div>
              <p className="muted small" style={{ marginBottom: 0 }}>
                BMI does not account for muscle mass — trained members often read
                “overweight” while being lean. Track the mirror, photos and performance too.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
