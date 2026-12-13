"use client";
import { useEffect, useRef, useState } from "react";

/**
 * "Amount received" field on the add-member form. Defaults to the plan
 * price, plus the admission fee only while "Admission fee paid" is
 * ticked, plus personal training only while that box is ticked. Once the
 * admin types an amount themselves it is left alone.
 */
export default function AddMemberAmount({
  plans,
  admissionPrice,
  personalTrainingPrice = 0,
}: {
  plans: Array<{ slug: string; price_pkr: number }>;
  admissionPrice: number;
  personalTrainingPrice?: number;
}) {
  const [amount, setAmount] = useState(plans[0]?.price_pkr ?? 0);
  const editedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = inputRef.current?.closest("form");
    if (!form) return;
    const planSelect = form.querySelector<HTMLSelectElement>('select[name="plan_slug"]');
    const admissionBox = form.querySelector<HTMLInputElement>('input[name="admission_paid"]');
    const ptBox = form.querySelector<HTMLInputElement>('input[name="personal_training"]');
    if (!planSelect || !admissionBox) return;
    const sync = () => {
      if (editedRef.current) return;
      const plan = plans.find((p) => p.slug === planSelect.value);
      setAmount((plan?.price_pkr ?? 0)
        + (admissionBox.checked ? admissionPrice : 0)
        + (ptBox?.checked ? personalTrainingPrice : 0));
    };
    planSelect.addEventListener("change", sync);
    admissionBox.addEventListener("change", sync);
    ptBox?.addEventListener("change", sync);
    sync();
    return () => {
      planSelect.removeEventListener("change", sync);
      admissionBox.removeEventListener("change", sync);
      ptBox?.removeEventListener("change", sync);
    };
  }, [plans, admissionPrice, personalTrainingPrice]);

  return (
    <input
      ref={inputRef}
      name="amount_pkr"
      type="number"
      min="0"
      step="1"
      value={amount}
      onChange={(e) => {
        editedRef.current = true;
        setAmount(Number(e.target.value));
      }}
    />
  );
}
