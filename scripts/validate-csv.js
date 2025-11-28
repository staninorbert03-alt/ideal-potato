// scripts/validate-csv.js
const fs = require('fs');
const csv = require('csv-parse/lib/sync');
const content = fs.readFileSync('./vocab-6500.csv', 'utf8');
const rows = csv(content, { columns: true, skip_empty_lines: true, trim: true });
let bad = 0;
rows.forEach((r, idx) => {
  if (!r.deutsch || !r.punjabi_latin || !r.punjabi_gurmukhi) {
    console.log('Zeile', idx+1, 'fehlend:', r);
    bad++;
  }
});
console.log('Fehlerhafte Zeilen:', bad);
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("❌ Fehler: SUPABASE_URL oder SUPABASE_SERVICE_ROLE_KEY fehlen.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_SUPABASE_URL=https://xeqjzvklphthjivgtuer.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=pk_...
SUPABASE_SERVICE_ROLE_KEY=sk_...
NEXT_PUBLIC_APP_URL=https://dein-app.vercel.app   # optional, für system-checks
