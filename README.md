# LIFE OS

Système personnel de gestion de vie. Mobile-first, arabe / anglais, local-first, coût : 0 DT.

## Architecture

| Couche | Choix | Pourquoi |
|---|---|---|
| Interface | React 19 + TypeScript + Vite + Tailwind v4 | Rapide, typé, compilé en fichiers statiques (web + futur APK Android) |
| Données locales | IndexedDB (Dexie) | L'app lit/écrit d'abord sur l'appareil : instantané et hors ligne |
| Synchronisation | `src/lib/sync.ts` ↔ Supabase (Postgres) | Même données sur téléphone et PC ; dernier écrit gagne |
| Authentification | Supabase Auth (email + mot de passe + 2FA TOTP) | Accès réservé au propriétaire |
| Sécurité BD | Row Level Security + politique « 2FA obligatoire si activée » | Même avec la clé publique, personne ne lit tes données |
| Prières | Calcul local (bibliothèque `adhan`, 18°/18°, Asr shafi'i) | Fonctionne hors ligne ; corrections ±min dans Paramètres |
| PWA | vite-plugin-pwa (service worker) | Installable, fonctionne hors ligne |

```
src/
  lib/        données, sync, auth, logique (habitudes, prières, dates, i18n)
  components/ design system (ui.tsx), navigation, formulaires
  pages/      Today, Tasks, Habits, Goals, Settings, Login
supabase/migrations/  schéma SQL
```

## Mise en route (une seule fois)

1. **Supabase → SQL Editor → New query** : colle le contenu de `supabase/migrations/0001_init.sql` → **Run**.
2. **Authentication → Users → Add user → Create new user** : ton email + un mot de passe fort, coche *Auto Confirm User*.
3. **Authentication → Sign In / Providers** : désactive **Allow new users to sign up** (personne d'autre ne pourra créer de compte).
4. En local : copie `.env.example` en `.env.local` (déjà fait sur ce PC), puis :
   ```
   npm install
   npm run dev
   ```
   Ouvre http://localhost:5173. Depuis le téléphone (même Wi-Fi) : `http://<IP-du-PC>:5173`.
5. Dans l'app → **Paramètres → Activer le 2FA** et scanne le QR avec Google Authenticator.

## Déploiement (Vercel, gratuit)

1. Pousse le dépôt sur GitHub (privé).
2. Vercel → **Add New → Project → Import** le dépôt.
3. **Environment Variables** : `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Deploy. Sur Android : ouvre l'URL dans Chrome → menu → **Installer l'application**.

## Règles de sécurité

- Aucune clé secrète dans le code ni dans `.env.local` : la clé *publishable* seulement.
- Les clés secrètes (IA, phase 3) vont dans **Supabase → Edge Functions → Secrets**.
- Export JSON/CSV et suppression définitive du compte dans **Paramètres**.

## Note Node.js

Le projet vise Node 20+ (Vercel utilise Node 22). Sur un PC encore en Node 18, la compilation de production
demande : `NODE_OPTIONS=--experimental-global-webcrypto npm run build`. Recommandé : installer Node 22 LTS.

## Feuille de route

- **Phase 1 (fait)** : architecture, connexion sécurisée + 2FA, sync, design, Today, Tâches, Habitudes, Objectifs, capture rapide, revue du soir.
- **Phase 2** : Calendrier, notifications (APK Android + notifications locales), Deen (adhkar sourcés, Quran), Fitness, Apparence, Carrière, Finances.
- **Phase 3** : Analytics, trackers personnalisés, Life Intelligence, assistant IA (Gemini via Edge Function).
- **Phase 4** : optimisation PWA, tests, revue de sécurité.
