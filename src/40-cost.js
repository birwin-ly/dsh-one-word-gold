    // ===== cost =====
    part('balanceStair', (() => {
    const PRICES = {
      // CNY per 1M tokens. Off-peak is the discounted tier; the window is
      // Beijing weekdays 09:00–12:00 and 14:00–18:00 (peak), chosen per request
      // from that event's timestamp and refreshed from the pricing document.
      'deepseek-flash': { peak: { hit: 0.04, miss: 2, out: 8 }, off: { hit: 0.02, miss: 1, out: 4 } },
      // DeepSeek-V4-Pro: 9 / 0.30 / 27 at peak, half price off-peak.
      'deepseek-v4-pro': { peak: { hit: 0.30, miss: 9, out: 27 }, off: { hit: 0.15, miss: 4.5, out: 13.5 } },
      'deepseek-chat': { peak: { hit: 0.04, miss: 2, out: 8 }, off: { hit: 0.02, miss: 1, out: 4 } },
      'deepseek-reasoner': { peak: { hit: 1.0, miss: 4, out: 16 }, off: { hit: 0.5, miss: 2, out: 8 } },
      default: { peak: { hit: 0.04, miss: 2, out: 8 }, off: { hit: 0.02, miss: 1, out: 4 } },
    };

    // Cadence: the rail bubble's fee and the session total refresh five times a
    // second, so a hover never shows a stale ¥.
    const TICK_MS = 200;
    const TURN_ATTR = 'data-dsh-cost';
    const TOTAL_ATTR = 'data-dsh-cost-total';
    const log = (...args) => { try { console.info('[cost-chip]', ...args); } catch { /* ignore */ } };

    const price = (model, tier) => {
      const key = typeof model === 'string' ? model.toLowerCase() : '';
      for (const name of Object.keys(PRICES)) {
        if (name === 'default') continue;
        if (key.includes(name)) return PRICES[name][tier] || PRICES[name].peak;
      }
      const fallback = PRICES.default;
      return fallback[tier] || fallback.peak;
    };

    // Peak windows in Beijing minutes. The host refreshes them from the pricing
    // document's footnote; this default is the current published rule
    // (Monday–Friday 09:00–12:00 and 14:00–18:00). Chinese public holidays are
    // not tracked, so a holiday weekday prices as peak.
    let PEAK_WINDOWS = [[9 * 60, 12 * 60], [14 * 60, 18 * 60]];

    // A route that runs on this machine costs nothing. Decided from the event's
    // provider and model id, never from a user-maintained name list.
    const ZERO_RATE = { hit: 0, miss: 0, out: 0 };

    function isLocalRoute(provider, model) {
      const haystack = `${provider || ''} ${model || ''}`.toLowerCase();
      return /llama|ollama|local/.test(haystack);
    }

    function tierOf(timeMs) {
      const stamp = typeof timeMs === 'number' && Number.isFinite(timeMs) ? timeMs : Date.now();
      const beijing = new Date(stamp + 8 * 3600 * 1000);
      const day = beijing.getUTCDay();
      if (day < 1 || day > 5) return 'off';
      const minutes = beijing.getUTCHours() * 60 + beijing.getUTCMinutes();
      for (const [start, end] of PEAK_WINDOWS) {
        if (minutes >= start && minutes < end) return 'peak';
      }
      return 'off';
    }

    // ── daily price refresh ────────────────────────────────────────────────
    // The host half parses the official pricing document once per app start and
    // serves it at this route; the constants above stay as the offline fallback.
    const PRICES_ROUTE = '/one-word-gold/prices';
    const PRICES_CACHE_KEY = 'one-word-gold:prices';
    let pricesFetchedAt = 0;

    function mergePrices(models) {
      if (models === null || typeof models !== 'object') return 0;
      let applied = 0;
      for (const [model, tiers] of Object.entries(models)) {
        if (!tiers || !tiers.peak || !tiers.off) continue;
        PRICES[model.toLowerCase()] = tiers;
        applied += 1;
      }
      return applied;
    }

    function loadCachedPrices() {
      try {
        const raw = localStorage.getItem(PRICES_CACHE_KEY);
        if (raw === null) return;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.models) {
          mergePrices(parsed.models);
          pricesFetchedAt = typeof parsed.fetchedAt === 'number' ? parsed.fetchedAt : 0;
          if (Array.isArray(parsed.peakWindows) && parsed.peakWindows.length > 0) PEAK_WINDOWS = parsed.peakWindows;
        }
      } catch { /* keep the built-in table */ }
    }

    async function refreshPrices() {
      try {
        const response = await fetch(PRICES_ROUTE, { headers: { accept: 'application/json' } });
        if (!response.ok) return;
        const payload = await response.json();
        if (!payload || !payload.models) return;
        const applied = mergePrices(payload.models);
        if (Array.isArray(payload.peakWindows) && payload.peakWindows.length > 0) PEAK_WINDOWS = payload.peakWindows;
        pricesFetchedAt = typeof payload.fetchedAt === 'number' ? payload.fetchedAt : Date.now();
        try {
          localStorage.setItem(PRICES_CACHE_KEY, JSON.stringify({
            fetchedAt: pricesFetchedAt, models: payload.models, peakWindows: PEAK_WINDOWS,
          }));
        } catch { /* cache is best-effort */ }
        log('prices applied', applied, 'models, fetched', new Date(pricesFetchedAt).toISOString());
      } catch { /* keep the built-in table */ }
    }

    // ── cost formatting ────────────────────────────────────────────────────
    function formatPerTurn(amount) {
      if (!(amount >= 0.0005)) return '¥0';
      return `¥${amount.toFixed(3)}`;
    }
    function formatTotal(amount) {
      if (!(amount >= 0.005)) return '¥0.00';
      return `¥${amount.toFixed(2)}`;
    }
    // Token counts are what users actually compare between turns; keep them
    // short so they fit beside the price chip.
    function formatTokens(tokens) {
      const value = Number(tokens);
      if (!Number.isFinite(value) || value <= 0) return '0';
      if (value < 1000) return String(Math.round(value));
      if (value < 1e6) return `${(value / 1000).toFixed(1)}k`;
      return `${(value / 1e6).toFixed(2)}M`;
    }
    function turnTokens(bucket) {
      if (!bucket) return 0;
      return bucket.input + bucket.output + bucket.read + bucket.write;
    }

    function apply(ctx) {
      let cache = { sessionId: '', revision: -1, source: false, useByTurn: new Map(), totals: null };
      let tickTimer = 0;
      let disposed = false;

      loadCachedPrices();
      void refreshPrices();

      const service = (name) => {
        try { return ctx.get(name) || undefined; } catch { return undefined; }
      };

      const chip = (attr, css) => {
        const element = document.createElement('span');
        element.setAttribute(attr, '');
        element.style.cssText = [
          'position:fixed', 'z-index:2147482100', 'pointer-events:none',
          'font-size:11px', 'line-height:14px', 'font-variant-numeric:tabular-nums',
          'letter-spacing:.2px', 'white-space:nowrap', 'user-select:none',
          'color:var(--dsw-alias-label-tertiary,#9aa0a6)', 'opacity:.92',
          css || '',
        ].join(';');
        return element;
      };

      function activeSessionId() {
        const node = document.querySelector(`${DOM.conversation}[data-conversation-session]`);
        return node === null ? undefined : node.getAttribute('data-conversation-session') || undefined;
      }

      function countOf(value) {
        return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
      }

      // Adapters report usage either on the event or in the last streamed chunk,
      // and field names differ per provider, so both shapes are normalized.
      function normalizeUsage(raw) {
        if (!raw || typeof raw !== 'object') return undefined;
        const input = countOf(raw.inputTokens ?? raw.promptTokens);
        const output = countOf(raw.outputTokens ?? raw.completionTokens);
        if (input === undefined && output === undefined) return undefined;
        return {
          input: input ?? 0,
          output: output ?? 0,
          read: countOf(raw.cacheReadTokens ?? raw.cachedTokens) ?? 0,
          write: countOf(raw.cacheWriteTokens) ?? 0,
        };
      }

      function usageOf(event) {
        const direct = normalizeUsage(event && event.usage);
        if (direct) return direct;
        const stream = event && Array.isArray(event.stream) ? event.stream : null;
        if (!stream) return undefined;
        for (let index = stream.length - 1; index >= 0; index -= 1) {
          const record = stream[index];
          if (!record) continue;
          const found = normalizeUsage(record.usage || (record.chunk && record.chunk.usage));
          if (found) return found;
        }
        return undefined;
      }

      // Session events are envelopes: { type, seq, time, data }. The payload
      // (turn, usage, message, stream) lives under data, and the price tier is
      // chosen from that event's own timestamp.
      // The renderer only holds the turns it has lazily loaded, so summing here
      // misses older turns of a long session. Ask the host for every usage event
      // in the log and use the loaded window only while that is in flight.
      const USAGE_URL = '/one-word-gold/session-usage';
      let usageCache = { sessionId: '', rows: [], at: 0, revision: -1, gen: 0, pending: false };

      function askUsage(sessionId, revision) {
        if (usageCache.sessionId !== sessionId) {
          usageCache = { sessionId, rows: [], at: 0, revision: -1, gen: usageCache.gen, pending: false };
        }
        if (usageCache.pending) return;
        const now = Date.now();
        const changed = usageCache.revision !== revision;
        const stale = usageCache.at === 0 || now - usageCache.at > 15000;
        if (!changed && !stale) return;
        if (usageCache.at !== 0 && now - usageCache.at < 2000) return;
        usageCache.pending = true;
        fetch(`${USAGE_URL}?session=${encodeURIComponent(sessionId)}`)
          .then((response) => (response.ok ? response.json() : null))
          .then((data) => {
            if (!data || data.ok !== true || !Array.isArray(data.rows)) return;
            usageCache = { sessionId, rows: data.rows, at: Date.now(), revision, gen: usageCache.gen + 1, pending: false };
          })
          .catch(() => {})
          .then(() => { usageCache.pending = false; });
      }

      /** The loaded turns, in the same shape the host route returns. */
      function loadedRows(snapshot) {
        const rows = [];
        for (const entry of snapshot.entries || []) {
          if (!entry || entry.type !== 'event') continue;
          const event = entry.event;
          if (!event) continue;
          if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') continue;
          const payload = event.data || event;
          if (typeof payload.turn !== 'number') continue;
          const usage = usageOf(payload);
          if (!usage) continue;
          const source = payload.message && payload.message.source;
          rows.push({
            turn: payload.turn,
            model: source && typeof source.model === 'string' ? source.model : '',
            provider: source && typeof source.provider === 'string' ? source.provider : '',
            time: typeof event.time === 'number' ? event.time : 0,
            usage,
          });
        }
        return rows;
      }

      /**
       * Union of the host's whole-log rows and the renderer's loaded window,
       * deduplicated by the event they both describe. The host may lag one
       * attempt behind; the loaded window never covers older turns.
       */
      function mergeRows(hostRows, loadedRowsList) {
        const seen = new Set();
        const merged = [];
        for (const row of hostRows) merged.push(row);
        for (const row of hostRows) {
          const u = row.usage || {};
          seen.add(`${row.turn}|${row.time}|${u.input}|${u.output}|${u.read}|${u.write}`);
        }
        for (const row of loadedRowsList) {
          const u = row.usage || {};
          const key = `${row.turn}|${row.time}|${u.input}|${u.output}|${u.read}|${u.write}`;
          if (seen.has(key)) continue;
          seen.add(key);
          merged.push(row);
        }
        return merged;
      }

      function collect(sessionId) {
        const sessions = service('sessions');
        if (!sessions || typeof sessions.binding !== 'function') return null;
        let binding;
        try { binding = sessions.binding(sessionId); } catch { binding = undefined; }
        if (!binding || !binding.eventSource) return null;
        const snapshot = binding.eventSource.getSnapshot();
        if (!snapshot) return null;
        askUsage(sessionId, snapshot.revision);
        const fromHost = usageCache.sessionId === sessionId && usageCache.rows.length > 0;
        // Merge instead of replace: the host snapshot covers the whole log but
        // can be a couple of seconds old, while the loaded window already holds
        // the attempt that just finished. Without the union the newest fee sits
        // on the old value until the next host refresh.
        const loaded = loadedRows(snapshot);
        const rows = fromHost ? mergeRows(usageCache.rows, loaded) : loaded;
        const stamp = fromHost ? `${usageCache.gen}:${snapshot.revision}` : snapshot.revision;
        if (cache.sessionId === sessionId && cache.revision === stamp && cache.source === fromHost) return cache;
        const useByTurn = new Map();
        const turnModels = new Map();
        const totals = { cost: 0, input: 0, output: 0, read: 0, write: 0, attempts: 0 };
        for (const row of rows) {
          const turn = row.turn;
          if (typeof turn !== 'number') continue;
          const usage = row.usage;
          if (!usage) continue;
          const model = typeof row.model === 'string' && row.model !== '' ? row.model : undefined;
          const provider = typeof row.provider === 'string' && row.provider !== '' ? row.provider : undefined;
          const local = isLocalRoute(provider, model);
          const tier = local ? 'off' : tierOf(row.time);
          const rate = local ? ZERO_RATE : price(model, tier);
          const uncached = Math.max(0, usage.input - usage.read - usage.write);
          const cost = (usage.read * rate.hit + (uncached + usage.write) * rate.miss + usage.output * rate.out) / 1e6;
          const bucket = useByTurn.get(turn) || { cost: 0, input: 0, output: 0, read: 0, write: 0, attempts: 0, tier: undefined };
          bucket.tier = tier;
          bucket.cost += cost;
          bucket.input += uncached;
          bucket.output += usage.output;
          bucket.read += usage.read;
          bucket.write += usage.write;
          bucket.attempts += 1;
          totals.cost += cost;
          totals.input += uncached;
          totals.output += usage.output;
          totals.read += usage.read;
          totals.write += usage.write;
          totals.attempts += 1;
          useByTurn.set(turn, bucket);
          if (model) turnModels.set(turn, model);
        }
        cache = { sessionId, revision: stamp, source: fromHost, useByTurn, turnModels, totals };
        return cache;
      }

      function turnCost(bucket) {
        return bucket && bucket.attempts > 0 ? bucket.cost : 0;
      }

      function modelOf(sessionId) {
        const sessions = service('sessions');
        if (!sessions || typeof sessions.binding !== 'function') return undefined;
        try {
          const binding = sessions.binding(sessionId);
          const snapshot = binding && binding.session && binding.session.getSnapshot
            ? binding.session.getSnapshot()
            : undefined;
          const selection = snapshot && snapshot.modelSelection;
          return selection && selection.lastUsed ? selection.lastUsed.model : undefined;
        } catch { return undefined; }
      }

      // ── surfaces are positioned on scroll/resize, not every frame ────────
      // The transcript scrolls (and DSH auto-scrolls while a turn streams), so
      // the total chip re-measures once per frame *while scrolling*. It used to
      // run an unconditional rAF loop for as long as the chip was on screen,
      // which kept a 60 fps querySelectorAll alive on an idle window.
      let followHandle = 0;
      const turnChip = chip(TURN_ATTR);
      const totalChip = chip(TOTAL_ATTR, 'font-size:11.5px;');

      function bubbleElement() {
        return document.querySelector('nav [role="tooltip"][id]')
          || document.querySelector('[role="tooltip"][id]');
      }

      // The rail reuses ONE tooltip element (stable id) for every hovered turn:
      // moving the pointer between dots only rewrites its text and moves
      // aria-describedby to the new mark. So the id alone cannot say which turn
      // is being previewed — the mark currently carrying aria-describedby can.
      function turnOfBubble(bubble) {
        const id = bubble && bubble.id;
        if (!id) return -1;
        const mark = document.querySelector(`button[aria-describedby="${id}"]`);
        const label = mark ? mark.getAttribute('aria-label') || '' : '';
        const matched = /\d+/.exec(label);
        return matched ? Number(matched[0]) : -1;
      }

      // The rail bubble is DSH UI built from fixed type tokens:
      //   --dsw-font-xs-strong-13 (prompt line, 500 13/20)
      //   --dsw-font-xxs-12       (response line, 12/18)
      // Override those two tokens on the bubble element so the bubble follows the
      // zoom but never grows past 120%.
      function bubbleScale() {
        let ratio = 1;
        try {
          const stored = Number.parseFloat(localStorage.getItem('one-word-gold:zoom'));
          if (Number.isFinite(stored) && stored >= 1) ratio = stored;
        } catch { /* ignore */ }
        return Math.min(ratio, 1.2);
      }

      function newestTurnRow() {
        const rows = document.querySelectorAll('[data-chat-turn]');
        let newest = null;
        let newestTurn = -1;
        for (const row of rows) {
          const turn = Number(row.getAttribute('data-chat-turn')) || 0;
          if (turn >= newestTurn) { newest = row; newestTurn = turn; }
        }
        return newest;
      }

      function placeAt(el, top, right) {
        el.style.top = `${Math.round(top)}px`;
        el.style.right = `${Math.round(right)}px`;
        el.style.left = 'auto';
      }

      function placeTotal() {
        if (disposed || !totalChip.isConnected) return;
        const row = newestTurnRow();
        if (!row) return;
        const rect = row.getBoundingClientRect();
        placeAt(totalChip, rect.bottom - 26, window.innerWidth - rect.right + 18);
      }

      // Single-flight: any number of scroll events in one frame collapse into a
      // single measurement, and nothing runs while the page is still.
      function startFollow() {
        if (followHandle !== 0 || disposed) return;
        followHandle = requestAnimationFrame(() => { followHandle = 0; placeTotal(); });
      }

      // ── surface 1: rail hover bubble, top-right ──────────────────────────
      // The rail bubble is 1.5x its natural width. The tooltip is built on the
      // hover frame, so the first measurement can land before layout exists
      // (natural === 0); retrying on the following frames keeps the width from
      // silently staying at 100% until the next hover.
      const RAIL_WIDTH = 1.5;
      function applyRailWidth(bubble, natural, sizeKey) {
        const wide = Math.max(160, Math.min(Math.round(natural * RAIL_WIDTH), Math.round(window.innerWidth * 0.7)));
        bubble.style.setProperty('width', `${wide}px`, 'important');
        bubble.style.setProperty('min-width', `${wide}px`, 'important');
        bubble.style.setProperty('max-width', `${wide}px`, 'important');
        bubble.setAttribute('data-owg-rail-key', sizeKey);
        bubble.setAttribute('data-owg-rail-width', String(wide));
      }
      function scheduleRailRetry(bubble, sizeKey, attempt) {
        if (attempt > 12 || disposed) return;
        window.setTimeout(() => {
          if (disposed || bubbleElement() !== bubble) return;
          const chipShown = turnChip.parentNode === bubble && turnChip.style.display !== 'none';
          if (chipShown) turnChip.style.display = 'none';
          bubble.style.removeProperty('width');
          bubble.style.removeProperty('min-width');
          bubble.style.removeProperty('max-width');
          const natural = bubble.getBoundingClientRect().width;
          if (chipShown) turnChip.style.display = '';
          if (natural > 0) applyRailWidth(bubble, natural, sizeKey);
          else scheduleRailRetry(bubble, sizeKey, attempt + 1);
        }, attempt === 0 ? 16 : 60);
      }

      function decorateBubble(data, model) {
        const bubble = bubbleElement();
        if (!bubble) { turnChip.remove(); return; }
        const turn = turnOfBubble(bubble);
        if (turn < 0) { turnChip.remove(); return; }
        const bucket = data.useByTurn.get(turn);
        // A finished turn with no recorded attempt is unknown, not free: show the
        // fee chip only then. The width/zoom block below runs regardless, so the
        // bubble lands at its final 1.5x size on the first frame instead of
        // jumping later when the fee finally arrives mid-stream.
        const hasFee = !!bucket && bucket.attempts > 0;
        if (hasFee) {
          // Peak / off-peak marker + price + tokens, e.g. `峰 ¥0.012 · 3.2k tok`.
          const tierMark = bucket.tier === 'peak' ? t('cost.tierPeak') : t('cost.tierOff');
          turnChip.textContent = `${tierMark} ${formatPerTurn(turnCost(bucket))} · ${formatTokens(turnTokens(bucket))} tok`;
          // The fee lives inside the bubble as its first line, left aligned and
          // black; it keeps a fixed size so the conversation zoom never scales it.
          turnChip.style.cssText = [
            'display:block', 'position:static', 'width:auto', 'margin:0 auto 2px 0',
            'overflow:visible', 'text-align:left', 'font-size:11px', 'line-height:14px',
            'font-variant-numeric:tabular-nums', 'letter-spacing:.2px',
            'white-space:nowrap', 'user-select:none', 'pointer-events:none',
            'color:#0f1115', 'opacity:1',
          ].join(';');
          if (bubble.firstChild !== turnChip) bubble.insertBefore(turnChip, bubble.firstChild);
        } else {
          turnChip.remove();
        }
        // Bubble text follows the zoom up to 120%, then stops. The base sizes are
        // the agreed rail defaults: prompt 16/24, response 14/21.
        try {
          const s = bubbleScale();
          bubble.setAttribute('data-owg-rail-bubble', '');
          // Width changes inside the transcript trigger the browser's scroll
          // anchoring, which yanked the view a couple of commands upward while a
          // turn was streaming. Opt out for the bubble itself.
          bubble.style.overflowAnchor = 'none';
          bubble.style.setProperty('--dsw-font-xs-strong-13', `500 ${16 * s}px/${24 * s}px var(--dsw-font-family)`);
          bubble.style.setProperty('--dsw-font-xxs-12', `${14 * s}px/${21 * s}px var(--dsw-font-family)`);
          // The agreed rail width is 1.5x the bubble's natural size. The fee line
          // is hidden during the measurement below, so its text never widens the
          // bubble; the width is re-measured only when the turn, the zoom or the
          // pane width changes.
          // textContent length is deliberately NOT part of the key: while a turn
          // streams, each token would otherwise retrigger a measure + forced
          // width change, thrashing layout (and the browser's scroll anchoring)
          // on every chunk. Measuring once per turn keeps the first-frame width
          // stable for the rest of the stream.
          const sizeKey = `${turn}|${Math.round(s * 100)}|${Math.round(bubble.parentElement ? bubble.parentElement.clientWidth : 0)}`;
          if (bubble.getAttribute('data-owg-rail-key') !== sizeKey) {
            // Measure the bubble without the fee line: the chip is in normal flow
            // so it stays readable, but it must not widen the 1.5x target.
            const chipShown = turnChip.parentNode === bubble && turnChip.style.display !== 'none';
            if (chipShown) turnChip.style.display = 'none';
            // min-width was pinned by the previous apply as well; leaving it
            // behind made every re-measure grow off the 1.5x target instead of
            // the natural width.
            bubble.style.removeProperty('width');
            bubble.style.removeProperty('max-width');
            bubble.style.removeProperty('min-width');
            const natural = bubble.getBoundingClientRect().width;
            if (chipShown) turnChip.style.display = '';
            if (natural > 0) applyRailWidth(bubble, natural, sizeKey);
            else scheduleRailRetry(bubble, sizeKey, 0);
          }
        } catch { /* ignore */ }
        startFollow();
      }

      // ── surface 2: newest completed turn, session total ─────────────────
      function decorateTotal(data, model) {
        const newest = newestTurnRow();
        if (!newest) { totalChip.remove(); return; }
        const totals = data.totals || { input: 0, output: 0, read: 0, write: 0, attempts: 0 };
        const total = turnCost(totals);
        if (totals.attempts === 0) { totalChip.remove(); return; }
        totalChip.textContent = `${t('cost.session')} ${formatTotal(total)} · ${formatTokens(turnTokens(totals))} tok`;
        if (totalChip.parentNode !== document.body) document.body.appendChild(totalChip);
        const rect = newest.getBoundingClientRect();
        placeAt(totalChip, rect.bottom - 26, window.innerWidth - rect.right + 18);
        startFollow();
      }

      // ── cadence ──────────────────────────────────────────────────────────
      // The painter below extends the fast window on every mutation, so a
      // streaming turn still refreshes the fee line every 200 ms while a quiet
      // window settles down to one tick per second.
      function loop() {
        if (disposed) return;
        tickTimer = window.setTimeout(() => {
          tickTimer = 0;
          if (disposed) return;
          tick();
          loop();
        }, TICK_MS);
      }

      function tick() {
        if (disposed) return;
        const sessionId = activeSessionId();
        if (!sessionId) { turnChip.remove(); totalChip.remove(); return; }
        const data = collect(sessionId);
        if (!data) { turnChip.remove(); totalChip.remove(); return; }
        const model = modelOf(sessionId);
        try { decorateBubble(data, model); } catch (error) { log('bubble failed', error && error.message); }
        try { decorateTotal(data, model); } catch (error) { log('total failed', error && error.message); }
      }

      ctx.effect(() => {
        log('cost chip mounted');
        // The rail bubble is created on hover and would otherwise stay at its
        // natural width until the next tick before the 1.5x width lands — that
        // late resize is the flicker. Paint it on the mutation instead: the
        // observer callback runs before the next paint, so the first frame the
        // user sees already has the final width. The 200ms tick then keeps the
        // fee and width fresh while the turn streams.
        let painted = '';
        let paintFrame = 0;
        const paint = () => {
          paintFrame = 0;
          if (disposed) return;
          try { tick(); } catch (error) { log('paint failed', error && error.message); }
        };
        const painter = typeof MutationObserver === 'function'
          ? new MutationObserver(() => {
            const bubble = bubbleElement();
            if (!bubble) return;
            // A new node, a different turn (the tooltip is reused while the
            // pointer moves between dots), or React replacing the children all
            // mean the fee line is missing or stale. Repaint before the next
            // frame so the first visible frame already carries the right ¥.
            const key = `${bubble.id || ''}|${turnOfBubble(bubble)}`;
            const chipMissing = turnChip.parentNode !== bubble;
            if (key === painted && !chipMissing) return;
            painted = key;
            if (paintFrame === 0) paintFrame = window.requestAnimationFrame(paint);
          })
          : null;
        if (painter) {
          painter.observe(document.body, {
            childList: true,
            subtree: true,
            // Moving between marks rewrites aria-describedby; without this the
            // reused tooltip never looks like it changed.
            attributes: true,
            attributeFilter: ['aria-describedby'],
          });
        }
        const onFollow = () => startFollow();
        document.addEventListener('scroll', onFollow, { capture: true, passive: true });
        window.addEventListener('resize', onFollow);
        loop();
        return () => {
          disposed = true;
          if (tickTimer) clearTimeout(tickTimer);
          if (painter) painter.disconnect();
          if (paintFrame) cancelAnimationFrame(paintFrame);
          if (followHandle) cancelAnimationFrame(followHandle);
          document.removeEventListener('scroll', onFollow, true);
          window.removeEventListener('resize', onFollow);
          turnChip.remove();
          totalChip.remove();
          log('disposed');
        };
      }, 'cost-chip: lifecycle');
    }
      return { apply };
    })());

