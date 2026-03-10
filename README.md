# Walburg Home – Familienorganisation

Familien-App für Aufgaben, Gamification und Walburg Noticeboard.

## Schnellstart (ohne Backend)

```bash
npm install
npm run dev
```

Die App läuft mit lokalem State – alle Daten gehen beim Neuladen verloren.

## Supabase (optional)

Für Persistenz und Realtime:

1. **Projekt erstellen** auf [supabase.com](https://supabase.com)

2. **Schema anlegen**: SQL aus `supabase/migrations/001_initial.sql` im Supabase SQL Editor ausführen

3. **Umgebungsvariablen** – `.env` im Projektroot:

   ```
   VITE_SUPABASE_URL=https://dein-projekt.supabase.co
   VITE_SUPABASE_ANON_KEY=dein-anon-key
   ```

4. **Dev-Server neu starten**

Die App nutzt dann automatisch Supabase für Aufgaben, Spezialaufgaben, Gamification und Walburg-Einträge – mit Realtime-Updates.

## Struktur

- `src/` – modulare Logik (constants, lib, hooks, services)
- `remixed-e3bc0835.tsx` – UI und Seiten
- `supabase/migrations/` – Schema-Definitionen
# familyapp
