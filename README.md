# She Sells Practice Portal

A community app for **She Sells with Brooke** members to find roleplay partners and book practice sales calls. Members post listings advertising the scenarios they want to practice (Connect, Discovery, Solution, RPP, Objection Handling, Other), and other members book a session through the poster's Calendly or Google Calendar link.

The app is being built as an installable **Progressive Web App** so members get a native-feeling experience on their phones while still working great on desktop.

## Stack

- **Frontend:** Vite + React 18 + TypeScript
- **UI:** shadcn/ui (Radix) + Tailwind CSS
- **Fonts:** Ivy Ora Display (headings), Inter (body)
- **State / data:** TanStack Query, React Router v6
- **Backend:** Supabase (Auth, Postgres, Realtime, Edge Functions, Storage)
- **Notifications:** Web Push via VAPID + Supabase Edge Functions
- **Hosting:** Vercel (custom domain: `shesellswithbrooke.shop`)

## Local development

Requires Node.js 20+.

```sh
npm install
npm run dev
```

App runs on `http://localhost:8080`.

## Environment variables

Create a `.env` file in the project root:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_VAPID_PUBLIC_KEY=
```

The Supabase service-role key and VAPID private key live only in Supabase Edge Function secrets — never in the frontend.

## Brand

| Token       | Value     |
| ----------- | --------- |
| Primary     | `#591c19` |
| Secondary   | `#e4a4bd` |
| Background  | `#ffffff` |
| Heading font | Ivy Ora Display |
| Body font    | Inter |

## Project structure

```
src/
  pages/         route components
  components/    shared components (incl. shadcn ui/)
  contexts/      React contexts (Auth)
  hooks/         custom hooks
  integrations/  Supabase client + types
  lib/           utilities
supabase/
  migrations/    SQL migrations
  functions/     Edge functions
```

## Deployment

Deployed to Vercel from the `main` branch. See `vercel.ts` (added in a later step) for build + routing config.
