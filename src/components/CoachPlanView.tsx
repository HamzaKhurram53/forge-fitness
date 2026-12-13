import type { CoachPlanT } from "@/lib/ai-features";

/** Designed presentation of an AI Coach plan — cards/tables, not a wall of text. */
export default function CoachPlanView({ plan }: { plan: CoachPlanT }) {
  const n = plan.nutrition;
  return (
    <div className="ai-plan">
      <p className="ai-summary">{plan.summary}</p>

      <div className="grid g2" style={{ alignItems: "start" }}>
        {plan.weeklySchedule.map((day, i) => (
          <div className="card ai-day" key={`${day.day}-${i}`}>
            <h4>{day.day}</h4>
            <p className="ai-focus">{day.focus}</p>
            <div className="ai-tablewrap">
              <table>
                <thead>
                  <tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Rest</th></tr>
                </thead>
                <tbody>
                  {day.exercises.map((ex, j) => (
                    <tr key={`${ex.name}-${j}`}>
                      <td>
                        <strong>{ex.name}</strong>
                        {ex.notes && <div className="muted small">{ex.notes}</div>}
                      </td>
                      <td className="mono">{ex.sets}</td>
                      <td className="mono">{ex.reps}</td>
                      <td className="mono">{ex.rest}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h4>Nutrition targets</h4>
        <div className="ai-macros">
          <div><span className="stat">{Math.round(n.calories)}</span><span className="muted small"> kcal / day</span></div>
          <div><span className="stat">{Math.round(n.protein_g)}g</span><span className="muted small"> protein</span></div>
          <div><span className="stat">{Math.round(n.carbs_g)}g</span><span className="muted small"> carbs</span></div>
          <div><span className="stat">{Math.round(n.fats_g)}g</span><span className="muted small"> fats</span></div>
          <div><span className="stat">{n.water_l}L</span><span className="muted small"> water</span></div>
        </div>
        {n.mealIdeas.length > 0 && (
          <>
            <p className="ai-focus" style={{ marginTop: 14 }}>Meal ideas</p>
            <ul className="ai-list">
              {n.mealIdeas.map((m, i) => <li key={i}>{m}</li>)}
            </ul>
          </>
        )}
      </div>

      <div className="grid g2" style={{ alignItems: "start", marginTop: 16 }}>
        {plan.progressionTips.length > 0 && (
          <div className="card">
            <h4>How to progress</h4>
            <ul className="ai-list">
              {plan.progressionTips.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
        )}
        {plan.safetyNotes.length > 0 && (
          <div className="card">
            <h4>Stay safe</h4>
            <ul className="ai-list">
              {plan.safetyNotes.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
