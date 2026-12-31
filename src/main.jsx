import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import App from './App';
import i18n from '@lib/i18n';
import { AdaptiveProvider } from '@context/AdaptiveContext';
import { DataServiceProvider } from '@services/data/DataServiceContext';
import { mockDataService } from '@services/data/mock/mockDataService';
import { seedEnforcementLedger } from '@services/data/mock/enforcementSeed';
import { seedSourceableRequisition } from '@services/data/mock/requisitionSeed';
import { seedSupplierApplications } from '@services/data/mock/applicationSeed';
import { seedRopFisikDraft } from '@services/data/mock/ropFisikDraftSeed';
import { seedWalkthroughSstp } from '@services/data/mock/walkthroughSstpSeed';
import { seedQ1 } from '@services/data/mock/q1Seed';
import { Q1_WEEK } from '@lib/datasetMode';
import { seedUserTestSetup } from '@services/data/mock/utSupplierSeed';
import {
  replayCommandLog,
  savedWorkKeys,
  utLogKey,
  withCommandLog
} from '@services/data/mock/withCommandLog';
import { withUtNames } from '@services/data/mock/withUtNames';
import { resolveUtMode, setUtMode, setWorkKept } from '@lib/utMode';
import { UT_ACCOUNT_KEY, readSavedUtAccount, setUtAccount } from '@lib/utAccount';
import { applyUtWording } from '@lib/utWording';
import { withChaos, chaosConfigFromEnv } from '@services/data/mock/withChaos';
import { queryClient } from '@services/query/queryClient';
/** @import { IDataService } from '@services/data/types' */
import './index.css';
// Paradise scope: whole system (preview). Removing this line removes the scoped focus rule.
document.documentElement.setAttribute('data-pds-theme', 'light');
import '@styles/tailwind.css';

// Chaos is dev-only and opt-in (VITE_CHAOS=on). import.meta.env.DEV is false
// in the production build, so withChaos is tree-shaken out of the Vercel bundle.
/** @type {IDataService} */
const baseService =
  import.meta.env.DEV && import.meta.env.VITE_CHAOS === 'on'
    ? withChaos(mockDataService, chaosConfigFromEnv())
    : mockDataService;

// Supplier user test — OPT-IN (`src/lib/utMode.js`). Only a visit through the
// test link (`?ut=1`) gets the prepared setup, and the commands that browser
// sends are saved and replayed after a reload (`withCommandLog.js`). Every other
// visit runs as it always did: fixtures, and a reload resets. Where the browser
// refuses a write, the setup still applies and nothing is saved, and the
// sample-data banner says so (`isWorkKept`).
const utStorage = (() => {
  try {
    return window.localStorage;
  } catch (err) {
    console.error('[UT setup] this browser offers no storage; a reload resets:', err);
    return null;
  }
})();

const utMode = resolveUtMode(utStorage, window.location, [
  UT_ACCOUNT_KEY,
  ...(utStorage ? savedWorkKeys(utStorage) : [])
]);
setWorkKept(utMode.keep);
setUtMode(utMode.setup);

// The supplier this browser is signed in as (`utAccount.js`), or null: the
// sample supplier. Its names go on outside the log, so saved work holds sample
// codes, and each account saves under its own key.
const account = utMode.setup ? readSavedUtAccount(utStorage) : null;
setUtAccount(account);
if (account) applyUtWording(i18n);
const workKey = utLogKey(account?.id ?? null);

/** @type {IDataService} */
const loggedService =
  utMode.keep && utStorage ? withCommandLog(baseService, utStorage, workKey) : baseService;
/** @type {IDataService} */
const service = account ? withUtNames(loggedService, account) : loggedService;

const renderApp = () =>
  ReactDOM.createRoot(
    /** @type {NonNullable<ReturnType<typeof document.getElementById>>} */ (
      document.getElementById('root')
    )
  ).render(
    <React.StrictMode>
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={queryClient}>
          <DataServiceProvider service={service}>
            <AdaptiveProvider>
              <App />
            </AdaptiveProvider>
          </DataServiceProvider>
        </QueryClientProvider>
      </I18nextProvider>
    </React.StrictMode>
  );

// CP-3 · E4 — the enforcement ledger's OPENING ACT, before the first paint.
//
// It is a DISPATCHED verb (so it lands in the DR-10 trail), and a dispatch is
// async, so the render waits for it. Racing it would not change what any gate
// DOES — an unseeded check derives `BLOCK / NO_SETTING_RECORDED`, the same
// consequence — but it would briefly make the PROVENANCE wrong, reporting
// "nobody has ruled" for a check the operator has ruled on.
//
// ⚠️ AND IT RENDERS EITHER WAY. A seed that does not land leaves the ledger
// empty, which is the SAFE state and an honest one; refusing to boot over lost
// provenance would trade a real capability for a cosmetic one. The failure is
// reported rather than swallowed — that is the part that must not be silent.
seedEnforcementLedger()
  .then((outcomes) => {
    const refused = outcomes.filter((o) => o.status === 'refused');
    if (refused.length > 0) {
      console.error('[CP-3 · E4] the enforcement seed did not land:', refused);
    }
  })
  .catch((err) => {
    console.error('[CP-3 · E4] the enforcement seed threw:', err);
  })
  // ⚠️ C.3 — THE DEMONSTRABLE APPROVED REQUISITION, GROWN THROUGH THE MACHINE.
  // Same contract as the enforcement seed above and for the same reasons: it
  // dispatches real verbs, it is idempotent, and it REPORTS a refusal rather
  // than swallowing one. It also renders either way — a seed that does not land
  // leaves the requisition wherever the machine left it, which is the honest
  // state; refusing to boot over a demonstration row would trade the whole app
  // for a walkthrough.
  .then(() => seedSourceableRequisition())
  .then((outcome) => {
    if (outcome.status === 'refused') {
      console.error('[C.3] the sourceable-requisition seed did not land:', outcome);
    }
  })
  .catch((err) => {
    console.error('[C.3] the sourceable-requisition seed threw:', err);
  })
  // ⚠️ B2 — THE REVIEW QUEUE, GROWN THROUGH THE MACHINE. Same contract as the
  // two seeds above: real dispatched verbs, idempotent, and a refusal is
  // REPORTED rather than swallowed. The rows stop at `Submitted` on purpose —
  // the reviewing is the operator's act on the surface, and a seed that did it
  // for them would remove the thing the lane exists to show.
  .then(() => seedSupplierApplications())
  .then((outcome) => {
    if (outcome.status === 'refused') {
      console.error('[B2] the supplier-application seed did not land:', outcome);
    }
  })
  .catch((err) => {
    console.error('[B2] the supplier-application seed threw:', err);
  })
  // E2E walkthrough 2026-11-12 — the SSTP pair's LTP A, Max PTI, supplier
  // stock and feedstock, through their verbs. Before the ROP Fisik seed and
  // the first render, so the DA publication seeded on first read reads LTP A.
  // Same contract: idempotent, a refusal is reported, the app renders either way.
  .then(async () => (Q1_WEEK === null ? seedWalkthroughSstp() : seedQ1()))
  .then((outcome) => {
    if (outcome.refused.length > 0) {
      console.error('[E2E walkthrough] some planning inputs were refused:', outcome.refused);
    }
  })
  .catch((err) => {
    console.error('[E2E walkthrough] the planning inputs seed threw:', err);
  })
  // BL-199 — one call-off drafted at ROP Fisik, grown through the trigger on a
  // sample eWM refresh (no stock figure moves). Same contract: idempotent, a
  // refusal is reported, and the app renders either way.
  .then(() => {
    if (Q1_WEEK !== null) return;
    const outcome = seedRopFisikDraft();
    if (outcome.status === 'refused') {
      console.error('[BL-199] the ROP Fisik draft seed drafted nothing:', outcome);
    }
  })
  .catch((err) => {
    console.error('[BL-199] the ROP Fisik draft seed threw:', err);
  })
  // Supplier user test, opt-in (`utMode`) — the two PTI setups, then the
  // participant's saved work, so a reload returns to where they were. Same
  // contract: idempotent, a refusal is reported, the app renders either way.
  // The replay goes through `mockDataService.commands`, never the chaos
  // wrapper (a random failure would drop saved work) and never a future
  // `httpDataService` (a replay would send the writes again).
  .then(async () => {
    if (!utMode.setup) return;
    const outcome = await seedUserTestSetup();
    if (outcome.refused.length > 0) {
      console.error('[UT setup] a setup was refused:', outcome.refused);
    }
    if (!utMode.keep || !utStorage) return;
    const replay = await replayCommandLog(mockDataService.commands, utStorage, workKey);
    if (replay.skipped.length > 0) {
      console.error('[UT setup] some saved work could not be applied again:', replay.skipped);
    }
  })
  .catch((err) => {
    console.error('[UT setup] the user-test setup threw:', err);
  })
  .then(renderApp);
