# Working in this repo

Travel agency back office and public site. One Next.js app with Keystone inside it. README.md lists everything that is built.

## Where things live
- `features/keystone/models/`: one file per list; register new ones in `models/index.ts`.
- `features/keystone/mutations/travel.ts`: staff operators and the public client operations (inquiry, proposal, invoice, portal, lookup). `mutations/journeys.ts`: set journeys, departures, online booking, newsletter. `mutations/index.ts` wires them into GraphQL.
- `features/keystone/lib/`: pure rules with tests beside them (`*.test.ts`). Money is in `travel-money.ts`, online booking rules in `journey-booking.ts`, payment settlement in `invoice-settlement.ts`.
- `features/platform/<slice>/`: staff screens (`screens/`, `components/`, `actions/`). Routes in `app/dashboard/(admin)/platform/` are thin wrappers using `gatePlatformPage`. The sidebar is `features/platform/lib/navigation.ts`.
- `features/storefront/`: public screens, components and server actions; routes in `app/(storefront)/`. Colours and layout classes are in `storefront.css`.
- `features/platform/onboarding/lib/seed.json` and `features/keystone/mutations/onboarding.ts`: first-run agency data.

## How to add a staff action
1. Write an operator in `mutations/travel.ts` or `mutations/journeys.ts` with `command(context, name, input, permission, async tx => …)`. It gives you the transaction, the idempotency replay and the permission check. Write an `audit(...)` row for every change.
2. Add the name to the allow-list in `features/platform/actions/operators.ts`.
3. Call it from a screen with `ActionButton`, `EntryDialog` or `runOperator`.
Status fields change only through operators. Nothing is deleted: records are cancelled, closed or archived.

## How to add a public action
Add a resolver in `mutations/`, declare it in `mutations/index.ts`, call it from a server action in `features/storefront/actions.ts` through `publicRequest`. Throw `refuse('…')` for messages a visitor may read; anything else is shown as a general error.

## Rules
- Money is integer cents with a currency code; percentages are basis points.
- No sandbox, demo or test mode and no core action behind an optional env var. Stripe test keys are the only test thing.
- Traveler date of birth, passport expiry and known traveler number are not readable through the generic API. Show them only through an operator that writes an audit row (see `departureTravelers`).

## Run, test, migrate
- `npm run dev` builds the schema, applies migrations and starts the app.
- After changing a model: `npm run migrate:gen -- --name <what_changed>`, then read the SQL. Migrations must be additive.
- `npx tsc --noEmit -p .` and `node --import tsx --test features/keystone/lib/<file>.test.ts`.
