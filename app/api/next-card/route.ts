import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
export const runtime = "edge";

export async function GET(req: Request) {
  try {
    const supabase = createServerSupabase();
    const url = new URL(req.url);
    const direction = (url.searchParams.get("direction") || "de->pa") as "de->pa" | "pa->de";
    const levelsParam = url.searchParams.get("levels") || "1";
    const sessionSize = Number(url.searchParams.get("session_size") || "20");
    const levels = levelsParam.split(",").map(s => Number(s));

    // Auth
    const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? null;
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const userId = userData.user.id;

    // 1) Due cards
    const nowISO = new Date().toISOString();
    const { data: due, error: dueErr } = await supabase
      .from("srs_status")
      .select("vocab_id, status, next_review_at")
      .eq("user_id", userId)
      .lte("next_review_at", nowISO)
      .limit(sessionSize);

    if (dueErr) console.warn("due err", dueErr);

    const chosen: { vocab_id: string; status: number }[] = (due || []).map((d:any) => ({ vocab_id: d.vocab_id, status: d.status }));

    // 2) If not enough, add new ones (status = 0) from allowed levels
    if (chosen.length < sessionSize) {
      const { data: profile } = await supabase.from("profiles").select("is_premium,total_learned").eq("id", userId).single();
      const allowedLevels = (profile?.is_premium) ? levels : levels.filter(l => l === 1);
      // fetch new vocabs not yet in srs_status
      const { data: newVocabs } = await supabase
        .from("vocab")
        .select("id, deutsch, punjabi_gurmukhi, punjabi_latin, level, beispiel_de, beispiel_pa")
        .in("level", allowedLevels)
        .limit(sessionSize - chosen.length);

      // insert srs_status rows for those new ones
      for (const v of newVocabs || []) {
        await supabase.from("srs_status").insert({ user_id: userId, vocab_id: v.id, status: 0 });
        chosen.push({ vocab_id: v.id, status: 0 });
      }
    }

    // 3) Load vocab data for chosen items
    const vocabIds = chosen.map(c => c.vocab_id);
    const { data: vocabs } = await supabase.from("vocab").select("*").in("id", vocabIds).limit(sessionSize);

    // 4) Build choices: for each vocab pick 2 distractors same level
    const resultCards: any[] = [];
    for (const v of vocabs || []) {
      const { data: distract } = await supabase
        .from("vocab")
        .select("id,deutsch,punjabi_gurmukhi,punjabi_latin,level")
        .eq("level", v.level)
        .neq("id", v.id)
        .limit(2);
      const choices = [v, ...(distract || [])].slice(0, 3);
      // shuffle choices
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [choices[i], choices[j]] = [choices[j], choices[i]];
      }
      resultCards.push({
        vocab: v,
        choices,
      });
    }

    const sessionProgress = { done: 0, total: sessionSize, total_learned: (await supabase.from("profiles").select("total_learned").eq("id", userId).single()).data?.total_learned ?? 0 };

    // Return only first card client will ask next as needed
    return NextResponse.json({ card: resultCards[0] ?? null, direction, sessionProgress });
  } catch (e:any) {
    console.error("next-card error", e);
    return NextResponse.json({ error: e.message ?? String(e) }, { status: 500 });
  }
}
import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { computeNextStatusOnAnswer } from "@/lib/srs";

export const runtime = "edge";

export async function POST(req: Request) {
  try {
    const supabase = createServerSupabase();
    const body = await req.json();
    const { vocab_id, chosen_id, correct } = body;
    const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? null;
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { data: userData } = await supabase.auth.getUser(token);
    if (!userData?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const userId = userData.user.id;

    // read current srs_status
    const { data: current } = await supabase.from("srs_status").select("*").eq("user_id", userId).eq("vocab_id", vocab_id).single();
    const curStatus = current?.status ?? 0;

    const { newStatus, nextDeltaSec } = computeNextStatusOnAnswer(curStatus, !!correct);

    const nextReview = new Date(Date.now() + nextDeltaSec * 1000).toISOString();

    // update srs_status
    await supabase.from("srs_status").update({
      status: newStatus,
      next_review_at: nextReview,
      last_reviewed_at: new Date().toISOString(),
      interval_seconds: nextDeltaSec,
      correct_streak: correct ? (current?.correct_streak ?? 0) + 1 : 0,
      updated_at: new Date().toISOString()
    }).eq("user_id", userId).eq("vocab_id", vocab_id);

    // award XP if correct
    let xpGain = correct ? (newStatus * 5) : 0; // Beispiel: status * 5 XP
    if (xpGain > 0) {
      const { data: prof } = await supabase.from("profiles").select("xp,total_learned").eq("id", userId).single();
      const newXp = (prof?.xp ?? 0) + xpGain;
      let total_learned = prof?.total_learned ?? 0;
      // if this moved to status 5 first time, increment total_learned
      if (correct && newStatus === 5 && (current?.status ?? 0) < 5) {
        total_learned += 1;
      }
      await supabase.from("profiles").update({ xp: newXp, total_learned }).eq("id", userId);
    }

    // log event
    await supabase.from("events").insert({
      user_id: userId,
      event_type: "review_answered",
      meta: { vocab_id, chosen_id, correct, xpGain },
      created_at: new Date().toISOString()
    });

    return NextResponse.json({ success: true, newStatus, nextReview, xpGain });
  } catch (e:any) {
    console.error("answer error", e);
    return NextResponse.json({ error: e.message ?? String(e) }, { status: 500 });
  }
}
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_SUPABASE_URL=https://xeqjzvklphthjivgtuer.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=pk_...
SUPABASE_SERVICE_ROLE_KEY=sk_...
NEXT_PUBLIC_APP_URL=https://dein-app.vercel.app   # optional, für system-checks
