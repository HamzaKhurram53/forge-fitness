"use client";
import { useActionState } from "react";
import CoachPlanView from "@/components/CoachPlanView";
import SubmitButton from "@/components/SubmitButton";
import { coachPlanFeedback, generateCoachPlan, type CoachState } from "@/app/portal/coach/actions";

/** AI Coach form + freshly generated plan with feedback buttons. */
export default function CoachForm() {
  const [state, action] = useActionState<CoachState, FormData>(generateCoachPlan, null);
  return (
    <div>
      <form action={action} className="card">
        <div className="ai-formgrid">
          <div>
            <label htmlFor="goal">Goal</label>
            <select id="goal" name="goal" required defaultValue="build_muscle">
              <option value="lose_fat">Lose fat</option>
              <option value="build_muscle">Build muscle</option>
              <option value="strength">Get stronger</option>
              <option value="general_fitness">General fitness</option>
            </select>
          </div>
          <div>
            <label htmlFor="experience">Experience</label>
            <select id="experience" name="experience" required defaultValue="beginner">
              <option value="beginner">Beginner (under 1 year)</option>
              <option value="intermediate">Intermediate (1-3 years)</option>
              <option value="advanced">Advanced (3+ years)</option>
            </select>
          </div>
          <div>
            <label htmlFor="daysPerWeek">Days per week</label>
            <select id="daysPerWeek" name="daysPerWeek" required defaultValue="4">
              {[2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{d} days</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sessionMinutes">Session length</label>
            <select id="sessionMinutes" name="sessionMinutes" required defaultValue="60">
              <option value="30">30 minutes</option>
              <option value="45">45 minutes</option>
              <option value="60">60 minutes</option>
              <option value="75">75 minutes</option>
              <option value="90">90 minutes</option>
              <option value="120">2 hours</option>
            </select>
          </div>
          <div>
            <label htmlFor="equipment">Equipment</label>
            <select id="equipment" name="equipment" required defaultValue="full_gym">
              <option value="full_gym">Full gym</option>
              <option value="dumbbells_only">Dumbbells only</option>
              <option value="bodyweight">Bodyweight only</option>
            </select>
          </div>
          <div>
            <label htmlFor="sex">Sex</label>
            <select id="sex" name="sex" required defaultValue="male">
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div>
            <label htmlFor="weightKg">Weight (kg)</label>
            <input id="weightKg" name="weightKg" type="number" min={30} max={300} step="0.5" required placeholder="75" />
          </div>
          <div>
            <label htmlFor="heightCm">Height (cm)</label>
            <input id="heightCm" name="heightCm" type="number" min={100} max={250} required placeholder="175" />
          </div>
          <div>
            <label htmlFor="age">Age</label>
            <input id="age" name="age" type="number" min={12} max={100} required placeholder="25" />
          </div>
          <div>
            <label htmlFor="diet">Diet preference</label>
            <select id="diet" name="diet" required defaultValue="no_restriction">
              <option value="no_restriction">No restriction</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="high_protein_budget">High protein, low budget</option>
              <option value="low_carb">Low carb</option>
            </select>
          </div>
        </div>
        <label htmlFor="limitations">Injuries or limitations (optional)</label>
        <textarea id="limitations" name="limitations" rows={2} maxLength={500}
          placeholder="e.g. sore left knee, avoid heavy squats" />
        <label htmlFor="dietNotes">Diet notes (optional)</label>
        <input id="dietNotes" name="dietNotes" maxLength={300}
          placeholder="e.g. no beef, eat at home mostly" />
        <p style={{ marginTop: 16, marginBottom: 0 }}>
          <SubmitButton pendingLabel="Building your plan…">Generate my plan</SubmitButton>
          <span className="muted small" style={{ marginLeft: 12 }}>Up to 5 plans per day. Takes a few seconds.</span>
        </p>
      </form>

      {state && (
        <p className={state.ok ? "success" : "error"} style={{ marginTop: 16 }} role="status">
          {state.message}
        </p>
      )}

      {state?.ok && state.plan && (
        <section style={{ marginTop: 18 }} aria-label="Your new AI plan">
          <h2>Your new plan</h2>
          <CoachPlanView plan={state.plan} />
          {state.planId && (
            <form action={coachPlanFeedback} className="ai-feedback">
              <input type="hidden" name="planId" value={state.planId} />
              <span className="muted small">Does this plan fit you?</span>
              <button className="btn ghost" name="feedback" value="fits" type="submit">This plan fits me</button>
              <button className="btn ghost" name="feedback" value="not_quite" type="submit">Not quite</button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
