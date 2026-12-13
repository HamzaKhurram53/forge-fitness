"use client";

import { useMemo, useState } from "react";
import { EQUIPMENT_FILTERS, MUSCLE_GROUPS, type Equipment } from "@/lib/exercises";
import ExerciseDemo from "@/components/ExerciseDemo";

// Muscle tabs + equipment filter over the static exercise library.
// Only the selected muscle renders, keeping the homepage DOM light.
export default function ExerciseLibrary() {
  const [muscleId, setMuscleId] = useState(MUSCLE_GROUPS[0].id);
  const [equipment, setEquipment] = useState<"All" | Equipment>("All");

  const group = MUSCLE_GROUPS.find((g) => g.id === muscleId) ?? MUSCLE_GROUPS[0];
  const exercises = useMemo(
    () => group.exercises.filter((e) => equipment === "All" || e.equipment === equipment),
    [group, equipment],
  );

  return (
    <div>
      <div className="ex-tabs" role="tablist" aria-label="Muscle groups">
        {MUSCLE_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={g.id === muscleId}
            className={`ex-tab${g.id === muscleId ? " on" : ""}`}
            onClick={() => setMuscleId(g.id)}
          >
            {g.name}
          </button>
        ))}
      </div>

      <div className="ex-filters" aria-label="Filter by equipment">
        {EQUIPMENT_FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={equipment === f}
            className={`ex-chip${equipment === f ? " on" : ""}`}
            onClick={() => setEquipment(f)}
          >
            {f}
          </button>
        ))}
      </div>

      <h3 className="ex-group-title">{group.name}</h3>
      <p className="muted" style={{ marginTop: 0 }}>{group.blurb}</p>

      {exercises.length === 0 ? (
        <p className="muted">
          No {equipment.toLowerCase()} exercises listed for {group.name.toLowerCase()} — try
          “All” equipment, or ask a FORGE trainer for an alternative.
        </p>
      ) : (
        <div className="grid g3">
          {exercises.map((e, i) => (
            <article className="card ex-card" key={e.name}>
              <ExerciseDemo demo={e.demo} variant={e.variant} label={e.name} index={i} />
              <div className="ex-card-head">
                <h4>{e.name}</h4>
                {e.best && <span className="pill pt">Best overall</span>}
              </div>
              <p className="ex-meta">
                <span>{e.equipment}</span>
                <span aria-hidden="true">·</span>
                <span>{e.difficulty}</span>
                <span aria-hidden="true">·</span>
                <span className="ex-sets">{e.setsReps}</span>
              </p>
              <p className="muted small" style={{ margin: "0 0 6px" }}>
                <strong className="ex-target-label">Targets:</strong> {e.target}
              </p>
              <p className="muted small" style={{ margin: 0 }}>{e.tips}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
