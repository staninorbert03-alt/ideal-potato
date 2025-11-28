"use client";
import React, { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Vocab = {
  id: string;
  deutsch: string;
  punjabi_gurmukhi: string;
  punjabi_latin: string;
  beispiel_de?: string;
  beispiel_pa?: string;
};

export default function LearningSession({ direction = "de->pa", levels = [1], sessionSize = 20 }: { direction?: "de->pa"|"pa->de"; levels?: number[]; sessionSize?: number }) {
  const [card, setCard] = useState<any|null>(null);
  const [choices, setChoices] = useState<Vocab[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: sessionSize, total_learned: 0 });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string|null>(null);

  useEffect(() => { loadNextCard(); }, []);

  async function loadNextCard() {
    setLoading(true);
    const session = await supabaseBrowser.auth.getSession();
    const token = session.data.session?.access_token;
    const res = await fetch(`/api/next-card?direction=${direction}&levels=${levels.join(",")}&session_size=${sessionSize}`, { headers: token ? { Authorization: `Bearer ${token}` } : undefined });
    const json = await res.json();
    if (json?.error) { setMessage(json.error); setLoading(false); return; }
    setCard(json.card?.vocab ?? null);
    setChoices(json.card?.choices ?? []);
    setProgress(json.sessionProgress ?? progress);
    setLoading(false);
  }

  async function submitAnswer(chosenId: string) {
    if (!card) return;
    const session = await supabaseBrowser.auth.getSession();
    const token = session.data.session?.access_token;
    const correct = chosenId === card.id;
    const res = await fetch("/api/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token ? `Bearer ${token}` : "" },
      body: JSON.stringify({ vocab_id: card.id, chosen_id: chosenId, correct })
    });
    const json = await res.json();
    if (json?.error) { setMessage(json.error); return; }
    setProgress(prev => ({ ...prev, done: prev.done + 1, total_learned: prev.total_learned + (json.xpGain ? 0 : 0) }));
    // kurz Feedback
    setMessage(correct ? "Richtig ✓" : "Falsch ✖ - wird zurückgesetzt");
    // kleine Pause, dann nächste Karte
    setTimeout(() => { setMessage(null); loadNextCard(); }, 700);
  }

  if (loading) return <div className="p-4">Lade Karte…</div>;
  if (!card) return <div className="p-4">Keine Karte verfügbar.</div>;

  return (
    <div className="p-4 max-w-md mx-auto">
      <div className="flex justify-between text-sm text-gray-500 mb-2">
        <div>Sitzung: {progress.done}/{progress.total}</div>
        <div>Gelernt: {progress.total_learned}</div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow mb-4 text-center">
        {direction === "de->pa" ? (
          <>
            <div className="text-lg font-semibold">{card.deutsch}</div>
            <div className="mt-3 text-2xl font-bold">{card.punjabi_gurmukhi}</div>
            <div className="text-sm italic text-gray-600 mt-1">{card.punjabi_latin}</div>
          </>
        ) : (
          <>
            <div className="text-lg font-semibold">{card.punjabi_gurmukhi}</div>
            <div className="text-sm italic text-gray-600 mt-1">{card.punjabi_latin}</div>
            <div className="mt-3 text-2xl font-bold">{card.deutsch}</div>
          </>
        )}

        <button onClick={() => alert(`${card.beispiel_de ?? ""}\n\n${card.beispiel_pa ?? ""}`)} className="mt-3 text-sm text-blue-600">Beispielsatz</button>
      </div>

      <div className="space-y-3">
        {choices.map(c => (
          <button key={c.id} onClick={() => submitAnswer(c.id)} className="w-full p-3 bg-slate-100 rounded text-left">
            {direction === "de->pa" ? (
              <div>
                <div className="font-semibold">{c.punjabi_gurmukhi}</div>
                <div className="text-sm italic text-gray-600">{c.punjabi_latin}</div>
              </div>
            ) : (
              <div>{c.deutsch}</div>
            )}
          </button>
        ))}
      </div>

      {message && <div className="mt-4 text-center text-sm">{message}</div>}
    </div>
  );
}
fastapi
uvicorn[standard]
requests
python-dotenv
pydantic

.env
.venv
node_modules
dist