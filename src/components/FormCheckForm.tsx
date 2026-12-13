"use client";
import { useActionState, useRef, useState } from "react";
import FormCheckResultView from "@/components/FormCheckResultView";
import SubmitButton from "@/components/SubmitButton";
import { FORM_EXERCISES } from "@/lib/prompts";
import { analyseForm, formCheckFeedback, type FormCheckState } from "@/app/portal/form-check/actions";

/**
 * AI Form Check form. The photo is compressed/resized in the browser
 * (max 1280px JPEG via canvas) before submit — faster uploads, smaller
 * AI cost, and the original never leaves the phone. The server analyses
 * it and discards it; only the result is stored.
 */
export default function FormCheckForm() {
  const [state, action] = useActionState<FormCheckState, FormData>(analyseForm, null);
  const [exercise, setExercise] = useState<string>("Squat");
  const [preview, setPreview] = useState<string>("");
  const [photoError, setPhotoError] = useState<string>("");
  const hiddenRef = useRef<HTMLInputElement>(null);

  async function onPhoto(file: File | undefined) {
    setPhotoError("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Please choose a JPG, PNG or WebP photo.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas unavailable");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      if (hiddenRef.current) hiddenRef.current.value = dataUrl;
      setPreview(dataUrl);
    } catch {
      setPhotoError("That photo could not be read. Please try another one.");
    }
  }

  return (
    <div>
      <form action={action} className="card">
        <div className="ai-formgrid">
          <div>
            <label htmlFor="exercise">Exercise</label>
            <select id="exercise" name="exercise" required value={exercise}
              onChange={(e) => setExercise(e.target.value)}>
              {FORM_EXERCISES.map((ex) => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </div>
          {exercise === "Other" && (
            <div>
              <label htmlFor="exerciseOther">Which exercise?</label>
              <input id="exerciseOther" name="exerciseOther" maxLength={80} placeholder="e.g. Romanian deadlift" />
            </div>
          )}
          <div>
            <label htmlFor="photo">Form photo</label>
            <input id="photo" type="file" accept="image/jpeg,image/png,image/webp"
              onChange={(e) => onPhoto(e.target.files?.[0])} />
          </div>
        </div>
        <input ref={hiddenRef} type="hidden" name="imageData" />
        <p className="muted small">
          Best results: full body in frame, side angle, good light, mid-rep.
          Your photo is analysed and then discarded — it is not stored.
        </p>
        {photoError && <p className="error" role="alert">{photoError}</p>}
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Your form photo preview" className="ai-preview" />
        )}
        <p style={{ marginTop: 16, marginBottom: 0 }}>
          <SubmitButton pendingLabel="Analysing your form…" disabled={!preview}>
            Check my form
          </SubmitButton>
          <span className="muted small" style={{ marginLeft: 12 }}>Up to 10 checks per day.</span>
        </p>
      </form>

      {state && (
        <p className={state.ok ? "success" : "error"} style={{ marginTop: 16 }} role="status">
          {state.message}
        </p>
      )}

      {state?.ok && state.result && (
        <section style={{ marginTop: 18 }} aria-label="Your form check result">
          <h2>Your result</h2>
          <FormCheckResultView result={state.result} />
          {state.checkId && (
            <form action={formCheckFeedback} className="ai-feedback">
              <input type="hidden" name="checkId" value={state.checkId} />
              <span className="muted small">Was this accurate?</span>
              <button className="btn ghost" name="feedback" value="accurate" type="submit">Accurate</button>
              <button className="btn ghost" name="feedback" value="not_accurate" type="submit">Not accurate</button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
