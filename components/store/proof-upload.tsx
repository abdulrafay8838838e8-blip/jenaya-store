"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { finishProofUpload, startProofUpload } from "@/lib/actions/store";
import { putFile, shrinkImage } from "@/lib/shrink-image";
import { MAX_PROOF_BYTES, proofTypes } from "@/lib/validate";

export function ProofUpload({ number, token, again }: { number: string; token: string; again: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const reference = useRef<HTMLInputElement>(null);

  function choose(f: File | undefined) {
    setError(null);
    setFile(null);
    if (!f) return;
    if (!(f.type in proofTypes)) return setError("That file type will not work. Choose a JPG, PNG, WebP or PDF.");
    if (f.type === "application/pdf" && f.size > MAX_PROOF_BYTES) return setError("That PDF is over 5 MB. Upload a screenshot instead.");
    setFile(f);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError("Choose your receipt first.");
    setState("sending");
    setError(null);
    try {
      const ready = await shrinkImage(file, 1800, "image/jpeg").catch(() => {
        throw new Error("That picture could not be opened. Try a screenshot instead.");
      });
      if (ready.size > MAX_PROOF_BYTES) throw new Error("That file is over 5 MB. Choose a smaller one.");
      const start = await startProofUpload(token, ready.type);
      if (!start.ok) throw new Error(start.message);
      await putFile(start.data.url, ready).catch(() => {
        throw new Error("The upload did not finish. Check your connection and try again.");
      });
      const done = await finishProofUpload(number, token, reference.current?.value ?? "", start.data.path);
      if (!done.ok) throw new Error(done.message);
      setState("done");
      router.refresh();
    } catch (err) {
      setState("idle");
      setError(err instanceof Error ? err.message : "The upload did not finish. Try again.");
    }
  }

  if (state === "done") return <p role="status" className="mt-6 font-semibold">Receipt sent. We will check it and update your order.</p>;
  return (
    <form onSubmit={send} className="mt-6 space-y-4 border-t border-leaf/15 pt-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="receipt" className="mb-1.5 block font-semibold">{again ? "Send another receipt" : "Upload your receipt"}</label>
          <input id="receipt" type="file" accept={Object.keys(proofTypes).join(",")} onChange={(e) => choose(e.target.files?.[0])} aria-describedby="receipt-h" aria-invalid={error ? true : undefined} className="field file:mr-3 file:rounded-full file:border-0 file:bg-mist file:px-4 file:py-1 file:font-semibold file:text-leaf" />
          <p id="receipt-h" className="mt-1.5 text-[0.95rem] text-moss">A screenshot, photo or PDF, up to 5 MB.</p>
        </div>
        <div>
          <label htmlFor="reference" className="mb-1.5 block font-semibold">Transaction ID <span className="font-normal text-moss">(optional)</span></label>
          <input id="reference" ref={reference} maxLength={100} className="field" />
        </div>
      </div>
      {error && <p role="alert" className="font-medium text-berry">{error}</p>}
      <button className="btn btn-main" disabled={state === "sending"}>{state === "sending" ? "Sending your receipt" : "Send receipt"}</button>
    </form>
  );
}
