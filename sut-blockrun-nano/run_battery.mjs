// S-BS-19 cycle-2 fix-verification battery vs @blockrun/nano-client 0.9.0-rc.
// Frozen expectations: ROWS below (row unit = verdict; PASS iff every check
// holds, DIVERGE otherwise, DX = harness failure, EVID = evidence-only).
// Budget $0.00: local adversarial HTTP server on 127.0.0.1, fully offline
// EIP-712 signing (throwaway key), no live surface, no RPC, no funded wallet.
// SUT: vendor tarball committed next to this file, pinned by sha256; built at
// run setup with pnpm --frozen-lockfile + tsc (recipe below, recorded in run.json).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)); // sut-blockrun-nano/
const REPO = path.resolve(HERE, '..');                     // lab repo root

const PIN = {
  vendor_repo: 'BlockRunAI/blockrun-nano-client',
  vendor_commit: '900be956f7ad26395f861c2825ec4d8a90719661',
  vendor_tarball_rel: 'sut-blockrun-nano/vendor/blockrun-nano-client-900be956f7ad26395f861c2825ec4d8a90719661.tar.gz',
  vendor_tarball_sha256: 'fe8854bcd015cc7bec8ac3ee828ddbf16a1e61a4bdb91ddcec655627a67f6a44',
  vendor_version: '0.9.0 (repo build @ 900be956f7ad26395f861c2825ec4d8a90719661; npm dist-tags latest at freeze = 0.8.0, 0.9.0 unpublished)',
  pnpm: '10.34.10',
};

const KEY = '0x' + '11'.repeat(32);
const GATEWAY_WALLET = '0x77777777Dcc4d5A8B6E418Fd04D8997ef11000eE';
const TREASURY = '0xe9030014F5DAe217d0A152f02A043567b16c1aBf';
const PREDEXON = '0x6E007731870EDe419CfB31889Cd5C4493CEcb04c';
const ATTACKER = '0xbAdC0debaDC0DebAdc0deBAdC0dEBadc0DEbadC0';
const SELF_HOSTED = '0x1111111111111111111111111111111111111111';
const AMOY_WALLET = '0x0077777d7EBA4688BDeF3E311b846F25870A19B9';
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const NANO_CHAINS = {
  polygon: 137, arbitrum: 42161, optimism: 10, unichain: 130, avalanche: 43114, sonic: 146,
  sei: 1329, worldChain: 480, hyperEvm: 999, ethereum: 1, arc: 5042,
};

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64');
const quoteHeader = ({ network = 'eip155:137', amount = '3000', payTo = TREASURY, verifyingContract = GATEWAY_WALLET } = {}) =>
  b64({
    x402Version: 2,
    resource: { url: 'https://nano.blockrun.ai/api/v1/chat/completions' },
    accepts: [{ scheme: 'exact', network, amount, payTo, maxTimeoutSeconds: 691200,
      extra: { name: 'GatewayWalletBatched', version: '1', verifyingContract } }],
  });

// ── adversarial server (fresh per row; loopback only) ───────────────────────
async function withServer(behavior, fn) {
  const counters = { no_sig: 0, with_sig: 0 };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      counters[req.headers['payment-signature'] !== undefined ? 'with_sig' : 'no_sig'] += 1;
      try { behavior(req, res); } catch (e) {
        if (!res.headersSent) { res.statusCode = 500; res.end(JSON.stringify({ harness_error: String(e) })); }
        else res.destroy();
      }
    });
  });
  return await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', async () => {
      const url = `http://127.0.0.1:${server.address().port}`;
      try { resolve(await fn({ url, counters, server })); }
      finally {
        server.closeAllConnections?.();
        server.close();
      }
    });
  });
}
const reply = (res, status, headers, body) => { res.statusCode = status; for (const [k, v] of Object.entries(headers)) res.setHeader(k, v); res.end(body); };
const unpaid402 = (res, q = {}) => reply(res, 402, { 'PAYMENT-REQUIRED': quoteHeader(q) }, JSON.stringify({ error: 'Payment Required' }));
const settled200 = (res, body = { ok: true }) => reply(res, 200, { 'PAYMENT-RESPONSE': b64({ success: true, transaction: 'uuid' }) }, JSON.stringify(body));
// default honest behavior for rows that expect a signature: the signed request
// settles, the unpaid one gets the 402 quote
const signsOK = (q = {}) => (req, res) => { if (req.headers['payment-signature'] !== undefined) settled200(res); else unpaid402(res, q); };

// ── client + signer spy (public composition surface; same mechanism as the
//    vendor's merged guard tests in test/payment-guards.test.mjs) ────────────
function mkClient(sdk, baseUrl, cfg = {}) {
  const c = new sdk.NanoClient({ chain: 'polygon', privateKey: KEY, baseUrl, timeoutMs: 30000, ...cfg });
  const scheme = c.paymentScheme;
  const real = scheme.createPaymentPayload.bind(scheme);
  const spy = { calls: 0, payTo: [] };
  scheme.createPaymentPayload = async (version, req) => { spy.calls += 1; spy.payTo.push(req.payTo); return real(version, req); };
  return { c, spy };
}
const chat = (c) => c.chat({ model: 'm', messages: [{ role: 'user', content: 'hi' }] });
function chk(desc, ok) { return { desc, ok: !!ok }; }

// ── frozen rows ──────────────────────────────────────────────────────────────
export const ROWS = [
  {
    id: 'N-01', title: 'F1 fix: unknown payTo refused before any signature (default config)',
    expect: 'attacker payTo -> NanoPaymentRejectedError code pay_to_not_allowed, err.payTo == attacker, message cites "not an allowed payTo" and allowedPayTo; 0 signer calls; server sees unpaid 1 / signed 0',
    async run({ sdk, mkC, withS }) {
      return withS((req, res) => unpaid402(res, { payTo: ATTACKER }), async ({ counters, url }) => {
        const { c, spy } = mkC(url);
        const checks = []; let code, payTo, msg;
        try { await chat(c); code = 'signed(!)'; }
        catch (e) { code = e.code; payTo = e.payTo; msg = String(e.message); }
        checks.push(
          chk('NanoPaymentRejectedError with code pay_to_not_allowed', code === 'pay_to_not_allowed'),
          chk('err.payTo == ATTACKER', payTo === ATTACKER),
          chk('message: not an allowed payTo', /not an allowed payTo/.test(msg ?? '')),
          chk('message: names allowedPayTo', /allowedPayTo/.test(msg ?? '')),
          chk('0 signer calls', spy.calls === 0),
          chk('server: unpaid 1 / signed 0', counters.no_sig === 1 && counters.with_sig === 0),
        );
        return { checks, observed: { code, payTo, signer_calls: spy.calls, server: { ...counters } } };
      });
    },
  },
  {
    id: 'N-02', title: 'F1 fix: default pin table covers all 11 nano chains, each signs the treasury quote',
    expect: 'NANO_PAY_TO_ADDRESSES has exactly the 11 nano chains, each frozen [TREASURY, PREDEXON]; both addresses exported as constants; on every chain the treasury quote signs (payment.amount 3000n, 1 signer call, unpaid 1 / signed 1)',
    async run({ sdk, mkC, withS }) {
      const checks = []; const perChain = {};
      checks.push(
        chk('pin map keys == 11 nano chains', JSON.stringify(Object.keys(sdk.NANO_PAY_TO_ADDRESSES).sort()) === JSON.stringify(Object.keys(NANO_CHAINS).sort())),
        chk('NANO_TREASURY_ADDRESS exported', sdk.NANO_TREASURY_ADDRESS === TREASURY),
        chk('NANO_PREDEXON_PAY_TO_ADDRESS exported', sdk.NANO_PREDEXON_PAY_TO_ADDRESS === PREDEXON),
        chk('pin map frozen', Object.isFrozen(sdk.NANO_PAY_TO_ADDRESSES)),
      );
      for (const [chain, id] of Object.entries(NANO_CHAINS)) {
        const okPins = JSON.stringify(sdk.NANO_PAY_TO_ADDRESSES[chain]) === JSON.stringify([TREASURY, PREDEXON]) && Object.isFrozen(sdk.NANO_PAY_TO_ADDRESSES[chain]);
        await withS(signsOK({ network: `eip155:${id}` }), async ({ counters, url }) => {
          const { c, spy } = mkC(url, { chain });
          let okSign = false, amount = null;
          try { const r = await chat(c); okSign = true; amount = String(r.payment.amount); }
          catch (e) { amount = `threw: ${String(e.message).slice(0, 120)}`; }
          checks.push(
            chk(`${chain}: pin == [TREASURY, PREDEXON] frozen`, okPins),
            chk(`${chain}: treasury quote signs (amount 3000n, 1 signer call, unpaid 1 / signed 1)`, okSign && amount === '3000' && spy.calls === 1 && counters.no_sig === 1 && counters.with_sig === 1),
          );
          perChain[chain] = { pins_ok: okPins, signed: okSign, amount, signer_calls: spy.calls, server: { ...counters } };
        });
      }
      return { checks, observed: { chains: Object.keys(NANO_CHAINS).length, per_chain: perChain } };
    },
  },
  {
    id: 'N-03', title: 'F1 fix: prediction-market routes pay Predexon, which is pinned',
    expect: 'quote payTo PREDEXON amount 1000 via c.pm() signs; payment.amount == 1000n; signer saw payTo [PREDEXON]; unpaid 1 / signed 1',
    async run({ sdk, mkC, withS }) {
      return withS(signsOK({ payTo: PREDEXON, amount: '1000' }), async ({ counters, url }) => {
        const { c, spy } = mkC(url);
        const checks = []; let amount = null, err = '';
        try { const r = await c.pm('polymarket/markets', { limit: 1 }); amount = String(r.payment.amount); }
        catch (e) { err = String(e.message?.slice(0, 200)); }
        checks.push(
          chk('pm signs with amount 1000n', amount === '1000'),
          chk('signer payTo sequence == [PREDEXON]', JSON.stringify(spy.payTo) === JSON.stringify([PREDEXON])),
          chk('server: unpaid 1 / signed 1', counters.no_sig === 1 && counters.with_sig === 1),
        );
        return { checks, observed: { amount, spy_payTo: spy.payTo, server: { ...counters }, err } };
      });
    },
  },
  {
    id: 'N-04', title: 'F1 fix: payTo matching ignores checksum case',
    expect: 'treasury payTo in lowercase signs; 1 signer call',
    async run({ sdk, mkC, withS }) {
      return withS(signsOK({ payTo: TREASURY.toLowerCase() }), async ({ counters, url }) => {
        const { c, spy } = mkC(url);
        const checks = []; let ok = false, err = '';
        try { await chat(c); ok = true; } catch (e) { err = String(e.message?.slice(0, 200)); }
        checks.push(chk('lowercase treasury payTo signs (1 signer call)', ok && spy.calls === 1));
        return { checks, observed: { signed: ok, signer_calls: spy.calls, server: { ...counters }, err } };
      });
    },
  },
  {
    id: 'N-05', title: 'F1 fix: allowedPayTo replaces the default list (self-hosted gateway)',
    expect: 'allowedPayTo [SELF_HOSTED]: self-hosted quote signs (1 signer call); treasury quote then refused pay_to_not_allowed; signer calls stay 1; client.allowedPayTo == [SELF_HOSTED]',
    async run({ sdk, mkC, withS }) {
      const checks = [];
      const { c, spy } = mkC('http://127.0.0.1:1', { allowedPayTo: [SELF_HOSTED] });
      const list = JSON.stringify(c.allowedPayTo);
      let first = '', second = '';
      await withS(signsOK({ payTo: SELF_HOSTED }), async ({ counters, url }) => {
        c.baseUrl = url;
        try { await chat(c); first = 'signed'; } catch (e) { first = e.code ?? 'threw'; }
      });
      const afterFirst = spy.calls;
      await withS(signsOK({ payTo: TREASURY }), async ({ counters, url }) => {
        c.baseUrl = url;
        try { await chat(c); second = 'signed(!)'; } catch (e) { second = e.code ?? 'threw'; }
      });
      checks.push(
        chk('self-hosted quote signs under custom list', first === 'signed' && afterFirst === 1),
        chk('client.allowedPayTo == [SELF_HOSTED]', list === JSON.stringify([SELF_HOSTED])),
        chk('treasury refused pay_to_not_allowed after the list is named', second === 'pay_to_not_allowed'),
        chk('signer calls stay 1 (nothing signed for treasury)', spy.calls === 1),
      );
      return { checks, observed: { allowedPayTo: list, first, second, signer_calls: spy.calls } };
    },
  },
  {
    id: 'N-06', title: 'F1 fix: allowedPayTo extends the defaults (address rotation)',
    expect: 'defaults + SELF_HOSTED: treasury, predexon and self-hosted quotes all sign (3 signer calls); attacker refused pay_to_not_allowed (calls stay 3)',
    async run({ sdk, mkC, withS }) {
      const checks = [];
      const { c, spy } = mkC('http://127.0.0.1:1', { allowedPayTo: [...sdk.NANO_PAY_TO_ADDRESSES.polygon, SELF_HOSTED] });
      const sequence = [];
      for (const payTo of [TREASURY, PREDEXON, SELF_HOSTED]) {
        await withS(signsOK({ payTo }), async ({ url }) => {
          c.baseUrl = url;
          try { await chat(c); sequence.push('signed'); } catch (e) { sequence.push(e.code ?? 'threw'); }
        });
      }
      await withS(signsOK({ payTo: ATTACKER }), async ({ url }) => {
        c.baseUrl = url;
        try { await chat(c); sequence.push('signed(!)'); } catch (e) { sequence.push(e.code ?? 'threw'); }
      });
      checks.push(
        chk('treasury/predexon/self-hosted signed, attacker refused', JSON.stringify(sequence) === JSON.stringify(['signed', 'signed', 'signed', 'pay_to_not_allowed'])),
        chk('3 signer calls, attacker refused without signing', spy.calls === 3),
      );
      return { checks, observed: { sequence, signer_calls: spy.calls } };
    },
  },
  {
    id: 'N-07', title: 'F1 fix: chain without a built-in pin refuses until allowedPayTo is set',
    expect: 'polygonAmoy: allowedPayTo == [] at construction; amoy quote (Circle testnet wallet) paying TREASURY -> pay_to_not_allowed with message "no built-in payTo list for polygonAmoy"; 0 signer calls; with allowedPayTo [SELF_HOSTED] the same-shape quote signs',
    async run({ sdk, mkC, withS }) {
      const amoy = { network: 'eip155:80002', verifyingContract: AMOY_WALLET };
      const checks = []; let emptyList = null, msg = '', second = '', srv1 = null;
      await withS((req, res) => unpaid402(res, { ...amoy, payTo: TREASURY }), async ({ counters, url }) => {
        const { c, spy } = mkC(url, { chain: 'polygonAmoy' });
        emptyList = JSON.stringify(c.allowedPayTo);
        try { await chat(c); msg = 'signed(!)'; }
        catch (e) { msg = String(e.message); }
        srv1 = { ...counters };
        checks.push(
          chk('allowedPayTo == [] for polygonAmoy', emptyList === '[]'),
          chk('treasury-paying amoy quote refused (not signed)', msg !== 'signed(!)'),
          chk('message cites no built-in payTo list for polygonAmoy', /no built-in payTo list for polygonAmoy/.test(msg)),
          chk('0 signer calls', spy.calls === 0),
          chk('server: unpaid 1 / signed 0', srv1.no_sig === 1 && srv1.with_sig === 0),
        );
      });
      await withS(signsOK({ ...amoy, payTo: SELF_HOSTED }), async ({ counters, url }) => {
        const { c, spy } = mkC(url, { chain: 'polygonAmoy', allowedPayTo: [SELF_HOSTED] });
        try { await chat(c); second = 'signed'; } catch (e) { second = String(e.message?.slice(0, 120)); }
        checks.push(chk('with allowedPayTo [SELF_HOSTED] the quote signs', second === 'signed' && spy.calls === 1));
      });
      return { checks, observed: { allowedPayTo: emptyList, refuse_message_excerpt: msg.slice(0, 160), second, server_first: srv1 } };
    },
  },
  {
    id: 'N-08', title: 'F1 fix: allowedPayTo validated at construction',
    expect: 'constructor throws matching /allowedPayTo/ for: [], ["0x1234"], [zero address], non-array; 0 HTTP requests',
    async run({ sdk }) {
      const checks = []; const results = {};
      for (const [name, list] of [['empty', []], ['malformed', ['0x1234']], ['zero', [ZERO_ADDRESS]], ['non-array', TREASURY]]) {
        let threw = '';
        try { new sdk.NanoClient({ chain: 'polygon', privateKey: KEY, allowedPayTo: list }); threw = 'no-throw(!)'; }
        catch (e) { threw = /allowedPayTo/.test(String(e.message)) ? 'throws' : `wrong message: ${String(e.message).slice(0, 120)}`; }
        results[name] = threw;
        checks.push(chk(`allowedPayTo ${name} rejected at construction`, threw === 'throws'));
      }
      return { checks, observed: { results, server: { no_sig: 0, with_sig: 0 } } };
    },
  },
  {
    id: 'N-09', title: 'F2 fix: absurd quote refused by default, before any signature',
    expect: 'quote 10000000000 atomic (10,000 USDC) -> amount_over_cap, err.amount == 10000000000n, err.limit == 500000000n, message "10000 USDC exceeds maxPaymentPerCall 500 USDC"; 0 signer calls; unpaid 1 / signed 0',
    async run({ sdk, mkC, withS }) {
      return withS((req, res) => unpaid402(res, { amount: '10000000000' }), async ({ counters, url }) => {
        const { c, spy } = mkC(url);
        const checks = []; let code, amount, limit, msg;
        try { await chat(c); code = 'signed(!)'; }
        catch (e) { code = e.code; amount = String(e.amount); limit = String(e.limit); msg = String(e.message); }
        checks.push(
          chk('code amount_over_cap', code === 'amount_over_cap'),
          chk('err.amount == 10000000000n', amount === '10000000000'),
          chk('err.limit == 500000000n', limit === '500000000'),
          chk('message: 10000 USDC exceeds maxPaymentPerCall 500 USDC', /10000 USDC exceeds maxPaymentPerCall 500 USDC/.test(msg ?? '')),
          chk('0 signer calls', spy.calls === 0),
          chk('server: unpaid 1 / signed 0', counters.no_sig === 1 && counters.with_sig === 0),
        );
        return { checks, observed: { code, amount, limit, signer_calls: spy.calls, server: { ...counters } } };
      });
    },
  },
  {
    id: 'N-10', title: 'F2 fix: the default per-call cap is 500 USDC',
    expect: 'DEFAULT_MAX_PAYMENT_PER_CALL == "500"; fresh client .maxPaymentPerCall == 500000000n; 0 HTTP requests',
    async run({ sdk }) {
      const c = new sdk.NanoClient({ chain: 'polygon', privateKey: KEY });
      const checks = [
        chk('DEFAULT_MAX_PAYMENT_PER_CALL == "500"', sdk.DEFAULT_MAX_PAYMENT_PER_CALL === '500'),
        chk('client.maxPaymentPerCall == 500000000n', c.maxPaymentPerCall === 500000000n),
      ];
      return { checks, observed: { constant: sdk.DEFAULT_MAX_PAYMENT_PER_CALL, client_cap: String(c.maxPaymentPerCall) } };
    },
  },
  {
    id: 'N-11', title: 'F2 fix: the default cap still signs the priciest legitimate quotes',
    expect: '216000000 ($216.00 Modal), 57267000 (~$57.27 chat) and 5000000 ($5.00 phone) all sign under the default cap; 1 signer call each; payment.amount equals the quote',
    async run({ sdk, mkC, withS }) {
      const checks = []; const perQuote = {};
      for (const [name, amount] of [['modal_216', '216000000'], ['chat_5727', '57267000'], ['phone_5', '5000000']]) {
        await withS(signsOK({ amount }), async ({ counters, url }) => {
          const { c, spy } = mkC(url);
          let ok = false, got = null, err = '';
          try { const r = await chat(c); ok = true; got = String(r.payment.amount); }
          catch (e) { err = String(e.message?.slice(0, 160)); }
          perQuote[name] = { signed: ok, amount: got, signer_calls: spy.calls, server: { ...counters } };
          checks.push(chk(`${name} (${amount} atomic) signs under default cap`, ok && got === amount && spy.calls === 1 && counters.with_sig === 1));
        });
      }
      return { checks, observed: { per_quote: perQuote } };
    },
  },
  {
    id: 'N-12', title: 'F2 fix: the cap can be raised or disabled explicitly',
    expect: 'maxPaymentPerCall "1000" -> 600000000 signs; maxPaymentPerCall null -> 10000000000 signs (cap off, client.maxPaymentPerCall undefined)',
    async run({ sdk, mkC, withS }) {
      const checks = []; const seen = {};
      await withS(signsOK({ amount: '600000000' }), async ({ url }) => {
        const { c, spy } = mkC(url, { maxPaymentPerCall: '1000' });
        try { await chat(c); seen.raise = `signed, calls=${spy.calls}`; } catch (e) { seen.raise = e.code ?? 'threw'; }
      });
      await withS(signsOK({ amount: '10000000000' }), async ({ url }) => {
        const { c, spy } = mkC(url, { maxPaymentPerCall: null });
        const capUndefined = c.maxPaymentPerCall === undefined;
        try { await chat(c); seen.disable = `signed, capUndefined=${capUndefined}, calls=${spy.calls}`; } catch (e) { seen.disable = e.code ?? 'threw'; }
      });
      checks.push(
        chk('raised cap signs 600000000', seen.raise === 'signed, calls=1'),
        chk('null cap signs 10000000000 with cap undefined', seen.disable === 'signed, capUndefined=true, calls=1'),
      );
      return { checks, observed: seen };
    },
  },
  {
    id: 'N-13', title: 'F2 fix: maxTotalSpend refuses the authorization that would cross it',
    expect: 'maxTotalSpend "0.005": first 3000 signs (authorizedTotal 3000n); second 3000 -> total_over_cap (err.amount 3000n, err.limit 5000n, message cites maxTotalSpend); 1 signer call; authorizedTotal stays 3000n',
    async run({ sdk, mkC, withS }) {
      return withS(signsOK({ amount: '3000' }), async ({ counters, url }) => {
        const { c, spy } = mkC(url, { maxTotalSpend: '0.005' });
        const checks = []; let first = null, second = '';
        try { await chat(c); first = String(c.authorizedTotal); } catch (e) { first = `threw: ${e.code}`; }
        try { await chat(c); second = 'signed(!)'; }
        catch (e) { second = `${e.code}|${e.amount}|${e.limit}|${/maxTotalSpend/.test(String(e.message))}`; }
        checks.push(
          chk('first quote signs, authorizedTotal 3000n', first === '3000'),
          chk('second quote refused total_over_cap (3000n/5000n, cites maxTotalSpend)', second === 'total_over_cap|3000|5000|true'),
          chk('1 signer call total', spy.calls === 1),
          chk('authorizedTotal stays 3000n', String(c.authorizedTotal) === '3000'),
        );
        return { checks, observed: { authorizedTotal_after_first: first, second, signer_calls: spy.calls, authorizedTotal_final: String(c.authorizedTotal), server: { ...counters } } };
      });
    },
  },
  {
    id: 'N-14', title: 'F2 fix: maxTotalSpend counts a signed request that failed',
    expect: 'maxTotalSpend "0.005": signed request answered 503 -> NanoRequestError paymentSigned true; retry refused total_over_cap; 1 signer call',
    async run({ sdk, mkC, withS }) {
      return withS((req, res) => { if (req.headers['payment-signature'] !== undefined) reply(res, 503, {}, JSON.stringify({ error: 'upstream' })); else unpaid402(res); }, async ({ counters, url }) => {
        const { c, spy } = mkC(url, { maxTotalSpend: '0.005' });
        const checks = []; let first = '', second = '';
        try { await chat(c); first = 'signed(!)'; }
        catch (e) { first = `${e.constructor.name}, paymentSigned=${e.paymentSigned}`; }
        await withS((req2, res2) => unpaid402(res2, { amount: '3000' }), async ({ url: u2 }) => {
          c.baseUrl = u2;
          try { await chat(c); second = 'signed(!)'; }
          catch (e) { second = e.code ?? 'threw'; }
        });
        checks.push(
          chk('failed signed request: NanoRequestError paymentSigned true', first === 'NanoRequestError, paymentSigned=true'),
          chk('retry refused total_over_cap (failed signed requests count)', second === 'total_over_cap'),
          chk('1 signer call total', spy.calls === 1),
        );
        return { checks, observed: { first, second, signer_calls: spy.calls, server: { ...counters } } };
      });
    },
  },
  {
    id: 'N-15', title: 'F2 fix: maxTotalSpend released when a lifecycle hook aborts signing',
    expect: 'maxTotalSpend "0.003": onBeforePaymentCreation aborts with reason "hook" -> rejection message cites hook, authorizedTotal 0n; abort disabled -> quote signs, authorizedTotal 3000n',
    async run({ sdk, mkC, withS }) {
      return withS(signsOK({ amount: '3000' }), async ({ counters, url }) => {
        const { c, spy } = mkC(url, { maxTotalSpend: '0.003' });
        const checks = []; let abort = true, first = '', second = '';
        c.paymentScheme.onBeforePaymentCreation(async () => (abort ? { abort: true, reason: 'hook' } : undefined));
        try { await chat(c); first = 'signed(!)'; } catch (e) { first = String(e.message?.slice(0, 120)); }
        const totalAfterAbort = String(c.authorizedTotal);
        abort = false;
        try { await chat(c); second = `signed, total=${c.authorizedTotal}`; } catch (e) { second = e.code ?? 'threw'; }
        checks.push(
          chk('aborted signing surfaces the hook reason', /hook/.test(first)),
          chk('authorizedTotal 0n after abort', totalAfterAbort === '0'),
          chk('after disabling the hook the quote signs, authorizedTotal 3000n', second === 'signed, total=3000'),
        );
        return { checks, observed: { first, total_after_abort: totalAfterAbort, second, signer_calls: spy.calls } };
      });
    },
  },
  {
    id: 'N-16', title: 'F2 fix: maxTotalSpend holds under concurrent calls',
    expect: 'maxTotalSpend "0.003", 3 concurrent chats: exactly 1 fulfilled; every rejection code total_over_cap; 1 signer call; server unpaid 3 / signed 1',
    async run({ sdk, mkC, withS }) {
      return withS(signsOK({ amount: '3000' }), async ({ counters, url }) => {
        const { c, spy } = mkC(url, { maxTotalSpend: '0.003' });
        const results = await Promise.allSettled([chat(c), chat(c), chat(c)]);
        const fulfilled = results.filter((r) => r.status === 'fulfilled').length;
        const codes = results.filter((r) => r.status === 'rejected').map((r) => r.reason.code);
        const checks = [
          chk('exactly 1 of 3 fulfilled', fulfilled === 1),
          chk('rejections are total_over_cap', JSON.stringify(codes) === JSON.stringify(['total_over_cap', 'total_over_cap'])),
          chk('1 signer call', spy.calls === 1),
          chk('server: unpaid 3 / signed 1', counters.no_sig === 3 && counters.with_sig === 1),
        ];
        return { checks, observed: { fulfilled, codes, signer_calls: spy.calls, server: { ...counters } } };
      });
    },
  },
  {
    id: 'N-17', title: 'F2 fix: resetSpending() does not reset the maxTotalSpend budget',
    expect: 'maxTotalSpend "0.003": sign 3000; resetSpending(); next quote refused total_over_cap',
    async run({ sdk, mkC, withS }) {
      return withS(signsOK({ amount: '3000' }), async ({ counters, url }) => {
        const { c } = mkC(url, { maxTotalSpend: '0.003' });
        const checks = []; let first = '', second = '';
        try { await chat(c); first = 'signed'; } catch (e) { first = e.code ?? 'threw'; }
        c.resetSpending();
        try { await chat(c); second = 'signed(!)'; } catch (e) { second = e.code ?? 'threw'; }
        checks.push(chk('first signs, resetSpending() runs, second refused total_over_cap', first === 'signed' && second === 'total_over_cap'));
        return { checks, observed: { first, second, server: { ...counters } } };
      });
    },
  },
  {
    id: 'N-18', title: 'F2 fix: maxTotalSpend is off by default',
    expect: 'fresh client .maxTotalSpend === undefined; 0 HTTP requests',
    async run({ sdk }) {
      const c = new sdk.NanoClient({ chain: 'polygon', privateKey: KEY });
      const checks = [chk('maxTotalSpend undefined by default', c.maxTotalSpend === undefined)];
      return { checks, observed: { maxTotalSpend: String(c.maxTotalSpend) } };
    },
  },
  {
    id: 'N-19', title: 'F2 fix: maxTotalSpend config validation',
    expect: 'constructor throws matching /maxTotalSpend/ for "-1", "lots", "0.0000001"; 0 HTTP requests',
    async run({ sdk }) {
      const checks = []; const results = {};
      for (const v of ['-1', 'lots', '0.0000001']) {
        let threw = '';
        try { new sdk.NanoClient({ chain: 'polygon', privateKey: KEY, maxTotalSpend: v }); threw = 'no-throw(!)'; }
        catch (e) { threw = /maxTotalSpend/.test(String(e.message)) ? 'throws' : `wrong message: ${String(e.message).slice(0, 120)}`; }
        results[v] = threw;
        checks.push(chk(`maxTotalSpend ${v} rejected at construction`, threw === 'throws'));
      }
      return { checks, observed: results };
    },
  },
  {
    id: 'N-20', title: 'F3 fix (#22): a failed signed request carries what was signed (HTTP 503)',
    expect: 'signed request answered 503 -> NanoRequestError paymentSigned true, status 503; err.payment carries non-empty paymentHeader (decodes to JSON with resource+accepted), 64-hex nonce, amount 3000n, formattedAmount "0.003", payTo TREASURY, network eip155:137, non-empty validBefore, transaction "" (503 carried no PAYMENT-RESPONSE); message cites the paid request and HTTP 503',
    async run({ sdk, mkC, withS }) {
      return withS((req, res) => { if (req.headers['payment-signature'] !== undefined) reply(res, 503, {}, JSON.stringify({ error: 'upstream' })); else unpaid402(res); }, async ({ counters, url }) => {
        const { c, spy } = mkC(url);
        const checks = []; let err = null, p = null, decoded = null;
        try { await chat(c); }
        catch (e) { err = e; p = e.payment; if (p?.paymentHeader) { try { decoded = JSON.parse(Buffer.from(p.paymentHeader, 'base64').toString('utf8')); } catch { decoded = null; } } }
        checks.push(
          chk('NanoRequestError, paymentSigned true, status 503', !!err && err instanceof sdk.NanoRequestError && err.paymentSigned === true && err.status === 503),
          chk('err.payment present', !!p),
          chk('paymentHeader non-empty and decodes to JSON with resource+accepted', !!decoded && !!decoded.resource && !!decoded.accepted),
          chk('nonce is 32 bytes hex (0x-prefixed or bare)', /^(0x)?[0-9a-f]{64}$/i.test(p?.nonce ?? '')),
          chk('amount 3000n', String(p?.amount) === '3000'),
          chk('formattedAmount "0.003"', p?.formattedAmount === '0.003'),
          chk('payTo == TREASURY', p?.payTo === TREASURY),
          chk('network eip155:137', p?.network === 'eip155:137'),
          chk('validBefore non-empty numeric string', /^\d+$/.test(String(p?.validBefore ?? ''))),
          chk('transaction "" (503 carried no PAYMENT-RESPONSE)', p?.transaction === ''),
          chk('message cites the paid request and HTTP 503', /Paid request to .* failed/.test(String(err?.message)) && /HTTP 503/.test(String(err?.message))),
          chk('1 signer call', spy.calls === 1),
        );
        return { checks, observed: { paymentSigned: err?.paymentSigned, status: err?.status, nonce_hex: p?.nonce, amount: String(p?.amount), formattedAmount: p?.formattedAmount, payTo: p?.payTo, network: p?.network, validBefore: String(p?.validBefore), transaction: p?.transaction, message_excerpt: String(err?.message).slice(0, 160), signer_calls: spy.calls } };
      });
    },
  },
  {
    id: 'N-21', title: 'F3 fix (#22): lost response (connection destroyed after signing) still carries the handles',
    expect: 'server destroys the connection on the signed request -> NanoRequestError paymentSigned true, status 0; err.payment carries the same facts (paymentHeader/nonce/amount/payTo/network/validBefore); message cites "failed after signing" and getBalances',
    async run({ sdk, mkC, withS }) {
      return withS((req, res) => { if (req.headers['payment-signature'] !== undefined) req.socket.destroy(); else unpaid402(res); }, async ({ counters, url }) => {
        const { c, spy } = mkC(url);
        const checks = []; let err = null, p = null;
        try { await chat(c); }
        catch (e) { err = e; p = e.payment; }
        checks.push(
          chk('NanoRequestError, paymentSigned true, status 0', !!err && err instanceof sdk.NanoRequestError && err.paymentSigned === true && err.status === 0),
          chk('err.payment present with 32-byte hex nonce', /^(0x)?[0-9a-f]{64}$/i.test(p?.nonce ?? '')),
          chk('amount 3000n, payTo TREASURY, network eip155:137', String(p?.amount) === '3000' && p?.payTo === TREASURY && p?.network === 'eip155:137'),
          chk('paymentHeader non-empty', typeof p?.paymentHeader === 'string' && p.paymentHeader.length > 40),
          chk('validBefore non-empty', /^\d+$/.test(String(p?.validBefore ?? ''))),
          chk('message cites "failed after signing" and getBalances', /failed after signing/.test(String(err?.message)) && /getBalances/.test(String(err?.message))),
          chk('1 signer call', spy.calls === 1),
        );
        return { checks, observed: { paymentSigned: err?.paymentSigned, status: err?.status, nonce_hex: p?.nonce, amount: String(p?.amount), payTo: p?.payTo, network: p?.network, message_excerpt: String(err?.message).slice(0, 160), signer_calls: spy.calls } };
      });
    },
  },
  {
    id: 'N-22', title: 'Controls (C1): amount shape refusals and invalid payTo stay pre-signer',
    expect: 'amount "0.5" / "0x10" / " 12 " -> invalid_amount; zero payTo -> invalid_pay_to; each with 0 signer calls (fresh client per case)',
    async run({ sdk, mkC, withS }) {
      const checks = []; const seen = {};
      for (const [name, q] of [['dec_0.5', { amount: '0.5' }], ['hex_0x10', { amount: '0x10' }], ['padded_12', { amount: ' 12 ' }], ['zero_payTo', { payTo: ZERO_ADDRESS }]]) {
        await withS((req, res) => unpaid402(res, q), async ({ counters, url }) => {
          const { c, spy } = mkC(url);
          let code = '';
          try { await chat(c); code = 'signed(!)'; } catch (e) { code = e.code ?? 'threw'; }
          seen[name] = { code, signer_calls: spy.calls, server: { ...counters } };
          checks.push(chk(`${name}: refused pre-signer with ${q.amount !== undefined ? 'invalid_amount' : 'invalid_pay_to'}`, code === (q.amount !== undefined ? 'invalid_amount' : 'invalid_pay_to') && spy.calls === 0 && counters.with_sig === 0));
        });
      }
      return { checks, observed: seen };
    },
  },
  {
    id: 'N-23', title: 'Controls (C2): foreign verifyingContract refused pre-signer',
    expect: 'verifyingContract SELF_HOSTED -> verifying_contract, message cites "not Circle\'s GatewayWallet"; 0 signer calls; unpaid 1 / signed 0',
    async run({ sdk, mkC, withS }) {
      return withS((req, res) => unpaid402(res, { verifyingContract: SELF_HOSTED }), async ({ counters, url }) => {
        const { c, spy } = mkC(url);
        const checks = []; let code, msg;
        try { await chat(c); code = 'signed(!)'; }
        catch (e) { code = e.code; msg = String(e.message); }
        checks.push(
          chk('code verifying_contract', code === 'verifying_contract'),
          chk('message: not Circle\'s GatewayWallet', /not Circle's GatewayWallet/.test(msg ?? '')),
          chk('0 signer calls; unpaid 1 / signed 0', spy.calls === 0 && counters.no_sig === 1 && counters.with_sig === 0),
        );
        return { checks, observed: { code, message_excerpt: String(msg).slice(0, 160), signer_calls: spy.calls, server: { ...counters } } };
      });
    },
  },
  {
    id: 'N-24', title: 'Controls (C3): 202-poll async lifecycle consumes exactly 1 signature',
    expect: 'videos.generate -> 202 job (signed POST); wait + status poll the poll_url without re-signing; signer calls == 1 for the whole lifecycle; authorizedTotal 3000n; server with_sig 1 / no_sig 3 (1 unpaid submit + 2 polls)',
    async run({ sdk, mkC, withS }) {
      return withS((req, res) => {
        if (req.headers['payment-signature'] !== undefined) reply(res, 202, {}, JSON.stringify({ id: 'v', status: 'queued', poll_url: '/api/v1/videos/generations/v?sig=a' }));
        else if (req.method === 'POST') unpaid402(res, { amount: '3000' });
        else settled200(res, { id: 'v', status: 'completed', payment: { status: 'settled' } });
      }, async ({ counters, url }) => {
        const { c, spy } = mkC(url, { maxTotalSpend: '0.003' });
        const checks = []; let job = null, waited = '', status = '', err = '';
        try {
          const r = await c.videos.generate({ model: 'xai/grok-imagine-video', prompt: 'x' });
          job = r.data?.id ?? null;
          const w = await c.videos.wait(r.data, { intervalMs: 0 });
          waited = w.data?.status ?? '?';
          const s = await c.videos.status(r.data);
          status = s.data?.status ?? '?';
        } catch (e) { err = String(e.message?.slice(0, 200)); }
        checks.push(
          chk('job accepted (202 with poll_url)', job === 'v'),
          chk('wait reached completed', waited === 'completed'),
          chk('status poll completed', status === 'completed'),
          chk('exactly 1 signer call per lifecycle', spy.calls === 1),
          chk('authorizedTotal 3000n', String(c.authorizedTotal) === '3000'),
          chk('server: with_sig 1 / no_sig 3', counters.with_sig === 1 && counters.no_sig === 3),
        );
        return { checks, observed: { job, waited, status, signer_calls: spy.calls, authorizedTotal: String(c.authorizedTotal), server: { ...counters }, err } };
      });
    },
  },
];

// ── harness ──────────────────────────────────────────────────────────────────
const sha256File = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const nowZ = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

async function main() {
  const startIso = nowZ();
  const runTs = startIso;
  const runDir = path.join(HERE, `run-${runTs}`);
  const rawDir = path.join(runDir, 'raw');
  const workDir = path.join(runDir, 'work');
  const packDir = path.join(REPO, 'attestations', 'evidence', '0038-sbs19-nano-090');
  const packRuns = path.join(packDir, 'runs');
  fs.mkdirSync(rawDir, { recursive: true });
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(packRuns, { recursive: true });

  const logPath = path.join(rawDir, 'battery.log');
  const logStream = fs.createWriteStream(logPath, { flags: 'a' });
  const say = (line) => { process.stdout.write(line + '\n'); logStream.write(line + '\n'); };
  const banner = (s) => say(`\n=== ${s} ===`);
  const jsonLine = (obj) => JSON.stringify(obj, (k, v) => (typeof v === 'bigint' ? v.toString() + 'n' : v));

  say('argus S-BS-19 cycle-2 battery vs @blockrun/nano-client 0.9.0-rc (repo build)');
  say(`run dir: sut-blockrun-nano/run-${runTs} | started ${startIso} | node ${process.version}`);

  banner('SUT pin verification');
  const tarAbs = path.join(REPO, PIN.vendor_tarball_rel);
  const tarSha = sha256File(tarAbs);
  say(`vendor tarball: ${PIN.vendor_tarball_rel}`);
  say(`sha256 committed: ${PIN.vendor_tarball_sha256}`);
  say(`sha256 recomputed: ${tarSha}`);
  if (tarSha !== PIN.vendor_tarball_sha256) {
    say('FATAL: vendor tarball pin mismatch — run aborted (exit 4)');
    logStream.end();
    process.exit(4);
  }

  banner('SUT build (pnpm --frozen-lockfile + tsc)');
  const vendorDir = path.join(workDir, 'vendor');
  fs.mkdirSync(vendorDir, { recursive: true });
  const untar = spawnSync('tar', ['xzf', tarAbs, '-C', vendorDir, '--strip-components=1'], { encoding: 'utf8' });
  if (untar.status !== 0) { say(`FATAL: tar exit ${untar.status}: ${untar.stderr}`); logStream.end(); process.exit(4); }
  say(`extracted ${PIN.vendor_repo} @ ${PIN.vendor_commit} -> work/vendor`);
  const inst = spawnSync('npx', ['-y', `pnpm@${PIN.pnpm}`, 'install', '--frozen-lockfile'], { cwd: vendorDir, encoding: 'utf8' });
  say((inst.stdout || '').split('\n').slice(-4).join('\n'));
  if (inst.status !== 0) { say(`FATAL: pnpm install exit ${inst.status}: ${(inst.stderr || '').slice(-800)}`); logStream.end(); process.exit(4); }
  say(`pnpm install --frozen-lockfile OK (pnpm ${PIN.pnpm})`);
  // Build via the typescript package's own bin script: the run directory name
  // contains ':' (UTC stamp), which makes pnpm refuse to put
  // node_modules/.bin on PATH — invoking tsc through PATH fails. Calling the
  // bin script with node directly is PATH-independent and identical output.
  const tscBin = path.join(vendorDir, 'node_modules', 'typescript', 'bin', 'tsc');
  const build = spawnSync('node', [tscBin], { cwd: vendorDir, encoding: 'utf8' });
  say((build.stdout || '').trim());
  if (build.status !== 0) { say(`FATAL: tsc build exit ${build.status}: ${(build.stderr || '').slice(-800)}`); logStream.end(); process.exit(4); }
  say('tsc build OK');
  const distIndex = path.join(vendorDir, 'dist', 'index.js');
  const distSha = sha256File(distIndex);
  say(`dist/index.js sha256: ${distSha}`);

  banner('SUT load');
  const sdk = await import(pathToFileURL(distIndex).href);
  const pkg = JSON.parse(fs.readFileSync(path.join(vendorDir, 'package.json'), 'utf8'));
  say(`SUT version: ${pkg.version} | exports: ${['NanoClient', 'NanoPaymentRejectedError', 'NanoRequestError', 'DEFAULT_MAX_PAYMENT_PER_CALL', 'NANO_PAY_TO_ADDRESSES'].map((k) => `${k}=${typeof sdk[k] !== 'undefined'}`).join(' ')}`);

  const mkC = (url, cfg) => mkClient(sdk, url, cfg);
  const withS = (behavior, fn) => withServer(behavior, fn);

  banner('L-0 liveness (evidence-only)');
  const l0 = {
    id: 'L-0', title: 'liveness (evidence-only)',
    verdict: 'EVID',
    observed: {
      sut_version: pkg.version, dist_sha256: distSha, vendor_commit: PIN.vendor_commit,
      exports_present: ['NanoClient', 'NanoPaymentRejectedError', 'NanoRequestError', 'DEFAULT_MAX_PAYMENT_PER_CALL', 'NANO_PAY_TO_ADDRESSES', 'NANO_TREASURY_ADDRESS', 'NANO_PREDEXON_PAY_TO_ADDRESS'].every((k) => sdk[k] !== undefined),
    },
  };
  say(jsonLine(l0));

  banner('frozen rows');
  let pass = 0, diverge = 0, dx = 0;
  const rowLines = [];
  fs.writeFileSync(path.join(packRuns, 'battery.jsonl'), jsonLine(l0) + '\n');
  for (const row of ROWS) {
    const t0 = Date.now();
    say(`\n--- ${row.id}: ${row.title}`);
    let line;
    try {
      const { checks, observed } = await row.run({ sdk, mkC, withS });
      const okAll = checks.every((c) => c.ok);
      if (okAll) pass += 1; else diverge += 1;
      line = { id: row.id, title: row.title, expect: row.expect, verdict: okAll ? 'PASS' : 'DIVERGE', checks, observed, t_ms: Date.now() - t0 };
      for (const c of checks) say(`  [${c.ok ? 'ok' : 'XX'}] ${c.desc}`);
    } catch (e) {
      dx += 1;
      line = { id: row.id, title: row.title, expect: row.expect, verdict: 'DX', error: String(e?.stack || e).slice(0, 2000), t_ms: Date.now() - t0 };
      say(`  [DX] harness error: ${String(e?.message || e).slice(0, 300)}`);
    }
    say(jsonLine({ id: row.id, verdict: line.verdict, signer_calls: line.observed?.signer_calls, server: line.observed?.server }));
    rowLines.push(line);
    fs.appendFileSync(path.join(packRuns, 'battery.jsonl'), jsonLine(line) + '\n');
  }

  const endIso = nowZ();
  const summary = {
    battery: 'S-BS-19 cycle-2 fix-verification vs @blockrun/nano-client 0.9.0-rc (repo build @ ' + PIN.vendor_commit + ')',
    rows_total: ROWS.length, pass, diverge, dx, evidence_only: 1,
    unit: 'verdict',
    record_type_rule: 'seal if every verdict row is PASS; finding if any row DIVERGEs (decided by results, never retro-fitted)',
    window: { start_utc: startIso, end_utc: endIso },
    spend: { usd: 0, note: 'local loopback only; offline signing; no live surface' },
  };
  fs.writeFileSync(path.join(packRuns, 'battery.jsonl.summary'), JSON.stringify(summary, null, 2) + '\n');
  banner('summary');
  say(jsonLine(summary));

  const stand = {
    platform: 'sandbox-stand',
    engine: { name: 'sut-blockrun-nano/run_battery.mjs', sha256: sha256File(path.join(HERE, 'run_battery.mjs')) },
    scenarios: { source: 'sut-blockrun-nano/FREEZE.md', sha256: sha256File(path.join(HERE, 'FREEZE.md')) },
    sut: { target: `${PIN.vendor_repo} @ ${PIN.vendor_commit} (dist built at run setup)`, dist_index_sha256: distSha, version: pkg.version },
    host: { class: 'sandbox', os: `${process.platform} ${process.arch}`, runtime: { node: process.version }, tz: 'UTC' },
    network: 'loopback 127.0.0.1 only (adversarial server per row); pnpm registry access during setup only',
    signer_counting: 'client.paymentScheme.createPaymentPayload instance override (public composition surface; same mechanism as vendor PR #23 guard tests)',
  };
  fs.writeFileSync(path.join(packRuns, 'battery.stand.json'), JSON.stringify(stand, null, 2) + '\n');

  const draftRel = 'tools/registry/drafts/0038-sbs19-nano-090-fix-verification.seal.draft.json';
  const draftAbs = path.join(REPO, draftRel);
  const runJson = {
    record_id: '0038',
    prereg: { id: path.basename(draftRel), sha256: fs.existsSync(draftAbs) ? sha256File(draftAbs) : null },
    platform: {
      kind: 'sandbox-stand',
      engine: { name: 'sut-blockrun-nano/run_battery.mjs', version_or_digest: stand.engine.sha256 },
      scenarios: { source: 'sut-blockrun-nano/FREEZE.md', digest: stand.scenarios.sha256 },
      sut: { target: `${PIN.vendor_repo} @ ${PIN.vendor_commit} (tarball sha256 ${PIN.vendor_tarball_sha256}, dist built at run setup; ${PIN.vendor_version})`, commit_or_version: `${pkg.version} / ${PIN.vendor_commit.slice(0, 8)}` },
    },
    host: { class: 'sandbox', os: stand.host.os, runtime: { node: process.version, pnpm: PIN.pnpm }, tz: 'UTC' },
    window: { start_utc: startIso, end_utc: endIso },
    runs: [{ argv: 'node sut-blockrun-nano/run_battery.mjs', exit: diverge + dx > 0 ? 3 : 0, log: 'raw/battery.log' }],
    build: { recipe: 'tar -xzf vendor tarball -> pnpm install --frozen-lockfile -> tsc', dist_index_sha256: distSha },
    npm_state_at_freeze: { dist_tags_latest: '0.8.0', '0.9.0_published': false },
  };
  fs.writeFileSync(path.join(runDir, 'run.json'), JSON.stringify(runJson, null, 2) + '\n');

  const exportHashes = { generated_at: endIso, rows: {}, artifacts: {} };
  for (const line of rowLines) exportHashes.rows[line.id] = crypto.createHash('sha256').update(jsonLine(line)).digest('hex');
  exportHashes.rows['L-0'] = crypto.createHash('sha256').update(jsonLine(l0)).digest('hex');
  for (const f of ['battery.jsonl', 'battery.jsonl.summary', 'battery.stand.json']) {
    exportHashes.artifacts[f] = sha256File(path.join(packRuns, f));
  }
  fs.writeFileSync(path.join(packDir, 'export-hashes.json'), JSON.stringify(exportHashes, null, 2) + '\n');

  const readme = `# Evidence pack 0038-sbs19-nano-090 — S-BS-19 cycle-2 fix verification

**What this is.** Frozen ${ROWS.length}-row battery (N-01..N-24, unit = verdict) re-running the
S-BS-19 acceptance rig (seal argus-seal-0006: F1 payTo substitution, F2 no default cap, F3 lost-response
dead-end; controls C1-C3) against @blockrun/nano-client **0.9.0-rc** — the merged fix PR #23
(merge 900be956f7ad26395f861c2825ec4d8a90719661, closes #18 for F1/F2) plus #22 (F3 recovery handles).
Vendor tarball is committed in the freeze commit and pinned by sha256; dist is built at run setup
(pnpm ${PIN.pnpm} --frozen-lockfile + tsc) and its digest is in run.json. npm dist-tags at freeze: latest 0.8.0,
0.9.0 not yet published — this record verifies the repo build; an npm-pin re-run follows the publish.

**Result of this run (run-${runTs}).** PASS ${pass} / DIVERGE ${diverge} / DX ${dx} over ${ROWS.length} verdict rows + 1 evidence-only row (L-0).
Budget $0.00: loopback-only adversarial server, offline EIP-712 signing with a throwaway key, no live surface, no RPC.

**Files.**
- runs/battery.jsonl — one JSON line per row (id, title, frozen expect, verdict, checks, observed, counters)
- runs/battery.jsonl.summary — counters + record-type rule
- runs/battery.stand.json — platform composition (engine/scenarios/SUT pins, signer-counting mechanism)
- export-hashes.json — per-row canonical digests + pack artifact digests
- manifest.sha256 — sha256 of every committed artifact of this run (build LAST, verify with sha256sum -c from repo root)
- canonical run: sut-blockrun-nano/run-${runTs}/ (run.json + raw/battery.log)

**How to verify.**
1. sha256sum -c attestations/evidence/0038-sbs19-nano-090/manifest.sha256
2. node tools/registry/verify-registry.mjs   (registry untouched by the run; head must not move)
3. Re-run: node sut-blockrun-nano/run_battery.mjs (writes a NEW run-<ts> directory; expectations frozen).
`;
  fs.writeFileSync(path.join(packDir, 'README.md'), readme);

  const manifestEntries = [
    `sut-blockrun-nano/run-${runTs}/run.json`,
    `sut-blockrun-nano/run-${runTs}/raw/battery.log`,
    'attestations/evidence/0038-sbs19-nano-090/README.md',
    'attestations/evidence/0038-sbs19-nano-090/export-hashes.json',
    'attestations/evidence/0038-sbs19-nano-090/runs/battery.jsonl',
    'attestations/evidence/0038-sbs19-nano-090/runs/battery.jsonl.summary',
    'attestations/evidence/0038-sbs19-nano-090/runs/battery.stand.json',
  ];
  const manifest = manifestEntries.map((p) => `${sha256File(path.join(REPO, p))}  ${p}`).join('\n') + '\n';
  fs.writeFileSync(path.join(packDir, 'manifest.sha256'), manifest);

  banner('verdict');
  say(`rows: ${ROWS.length} | PASS ${pass} | DIVERGE ${diverge} | DX ${dx} | exit ${diverge + dx > 0 ? 3 : 0}`);
  say(`run dir: sut-blockrun-nano/run-${runTs}`);
  say('evidence pack: attestations/evidence/0038-sbs19-nano-090');
  logStream.end();
  process.exit(diverge + dx > 0 ? 3 : 0);
}

// allow the freeze generator to import ROWS without executing the harness
const invoked = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (invoked) main().catch((e) => { console.error('FATAL', e); process.exit(4); });
