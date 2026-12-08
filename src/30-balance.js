    // ===== balance =====
    part('balanceLeft', (() => {
    const CHIP_ATTR = 'data-dsh-balance-chip';
    const POLL_MS = 15000;
    const IDLE_MS = 3000;
    const MEASURE_MS = 400;
    const PENDING = '¥···';
    // Peak billing tier: Beijing weekdays 09:00–12:00 and 14:00–18:00, the same
    // windows the cost part uses; the dot it shows is red at peak, blue off it.
    const PEAK_COLOR = 'rgb(230,65,65)';
    const OFF_COLOR = 'rgb(65,118,230)';
    const FALLBACK_PEAK_WINDOWS = [[540, 720], [840, 1080]];
    let windowsCache = { at: 0, windows: FALLBACK_PEAK_WINDOWS };

    const log = (...args) => { try { console.info('[balance-chip]', ...args); } catch { /* ignore */ } };

    function group(amount) {
      const cents = Math.floor(amount * 100) / 100;
      const fixed = cents.toFixed(2);
      const [integer, fraction] = fixed.split('.');
      return `${Number(integer).toLocaleString()}.${fraction}`;
    }
    function format(amount) {
      const value = Number(amount);
      if (!Number.isFinite(value)) return '';
      if (value === 0) return '¥0.00';
      if (value < 0) return `-¥${Math.abs(value) > 0.01 ? group(Math.abs(value)) : '0.01'}`;
      if (value < 0.01) return '¥<0.01';
      return `¥${group(value)}`;
    }

    function pickWallet(balance) {
      const wallets = Array.isArray(balance.value) ? balance.value : [];
      const bonus = Array.isArray(balance.bonusWallets) ? balance.bonusWallets : [];
      const cny = wallets.find((wallet) => wallet.currency === 'CNY');
      if (cny) return cny;
      if (wallets.length > 0) return wallets[0];
      const bonusCny = bonus.find((wallet) => wallet.currency === 'CNY');
      if (bonusCny) return bonusCny;
      return bonus.length > 0 ? bonus[0] : undefined;
    }

    function launcherButton() {
      return document.querySelector('button[aria-haspopup="menu"][data-signed-out]');
    }

    function apply(ctx) {
      let text = PENDING;
      let disposed = false;
      let busy = false;
      let pollTimer = 0;
      let idleTimer = 0;
      let measureTimer = 0;
      let gateInstalled = false;

      const service = (name) => {
        try { const found = ctx.get(name); if (found) return found; } catch { /* ignore */ }
        return undefined;
      };

      const chip = document.createElement('span');
      chip.setAttribute(CHIP_ATTR, '');
      chip.setAttribute('aria-hidden', 'true');
      chip.style.cssText = [
        'position:fixed', 'z-index:2147482000', 'pointer-events:none',
        'transform:translateY(-50%)', 'font-size:12px', 'line-height:16px',
        'font-variant-numeric:tabular-nums', 'letter-spacing:.2px', 'white-space:nowrap',
        'color:var(--dsw-alias-label-tertiary,#9aa0a6)', 'opacity:.9', 'user-select:none',
        'display:none', 'align-items:center', 'gap:4px', 'max-width:180px',
      ].join(';');

      const dot = document.createElement('span');
      dot.setAttribute('data-dsh-balance-dot', '');
      dot.setAttribute('aria-hidden', 'true');
      dot.style.cssText = [
        // Keep the dot the size of the ¥ glyph: 1em tracks the chip font-size.
        // The chip is a flex row with align-items:center, so the dot and the ¥
        // share one horizontal axis without baseline hacks.
        'display:inline-block', 'width:1em', 'height:1em', 'border-radius:50%',
        'flex:none', 'background:#4176e6',
      ].join(';');

      const label = document.createElement('span');
      label.setAttribute('data-dsh-balance-text', '');
      label.textContent = text;

      chip.appendChild(dot);
      chip.appendChild(label);

      const setText = (next) => {
        if (next === text) return;
        text = next;
        label.textContent = next;
        refreshDot();
        log('text ->', next);
      };

      // The cost part publishes the live peak windows in the price cache; fall
      // back to the built-in DeepSeek windows until the first refresh lands.
      function peakWindows() {
        const now = Date.now();
        if (now - windowsCache.at < 60000) return windowsCache.windows;
        let windows = FALLBACK_PEAK_WINDOWS;
        try {
          const cached = JSON.parse(localStorage.getItem('one-word-gold:prices') || 'null');
          if (cached && Array.isArray(cached.peakWindows) && cached.peakWindows.length > 0) {
            windows = cached.peakWindows;
          }
        } catch { /* ignore */ }
        windowsCache = { at: now, windows };
        return windows;
      }

      function isPeakNow() {
        // Peak windows are Beijing time (UTC+8), Monday–Friday.
        const shifted = new Date(Date.now() + 8 * 3600 * 1000);
        const date = shifted.toISOString().slice(0, 10);
        const weekday = shifted.getUTCDay();
        let holidays = [];
        let workdays = [];
        try {
          const cached = JSON.parse(localStorage.getItem('one-word-gold:prices') || 'null');
          if (cached) {
            if (Array.isArray(cached.holidays)) holidays = cached.holidays;
            if (Array.isArray(cached.workdays)) workdays = cached.workdays;
          }
        } catch { /* ignore */ }
        const holiday = holidays.includes(date);
        const makeUp = workdays.includes(date);
        if (holiday && !makeUp) return false;
        if (!makeUp && (weekday === 0 || weekday === 6)) return false;
        const minutes = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
        return peakWindows().some((window) => Array.isArray(window) && minutes >= window[0] && minutes < window[1]);
      }

      function refreshDot() {
        const peak = isPeakNow();
        dot.style.background = peak ? PEAK_COLOR : OFF_COLOR;
        dot.style.display = text === '' ? 'none' : 'inline-block';
      }

      function measure() {
        refreshDot();
        const button = launcherButton();
        if (!button) {
          chip.style.display = 'flex';
          chip.style.left = '16px';
          chip.style.top = `${window.innerHeight - 28}px`;
          chip.style.right = 'auto';
          return;
        }
        const rect = button.getBoundingClientRect();
        const collapsed = button.getAttribute('data-collapsed') === 'true';
        const signedOut = button.getAttribute('data-signed-out') === 'true';
        const roomy = rect.width >= 90 && rect.height > 0;
        if (collapsed || signedOut || !roomy) { chip.style.display = 'none'; return; }
        chip.style.display = 'flex';
        chip.style.left = 'auto';
        chip.style.right = `${Math.max(4, Math.round(window.innerWidth - rect.right) + 14)}px`;
        chip.style.top = `${Math.round(rect.top + rect.height / 2)}px`;
      }

      function metadata() {
        let version = '0.2.2-rc.5';
        let locale = 'zh-CN';
        try {
          const boot = window.__DSH_BOOT__;
          if (boot && boot.release && typeof boot.release.version === 'string') version = boot.release.version;
        } catch { /* ignore */ }
        try {
          const localeService = service('locale');
          const active = localeService && localeService.getSnapshot && localeService.getSnapshot().active;
          if (typeof active === 'string' && active !== '') locale = active;
        } catch { /* ignore */ }
        return { version, locale, timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 };
      }

      async function readBalance() {
        if (busy || disposed) return;
        busy = true;
        try {
          const remote = service('remote.account')
            || (() => { try { return ctx.remote && ctx.remote.account; } catch { return undefined; } })();
          if (!remote || typeof remote.getBalance !== 'function') {
            log('account remote unreachable');
            setText('');
            measure();
            return;
          }
          const result = await remote.getBalance(metadata());
          if (disposed) return;
          if (!result || result.ok !== true) {
            const code = result && result.error && (result.error.code || result.error.kind);
            log('getBalance rejected', result && result.error);
            setText('');
            return;
          }
          const balance = result.value;
          if (!balance || balance.status !== 'ready') {
            log('balance not ready', balance && balance.status);
            return;
          }
          const wallet = pickWallet(balance);
          if (wallet === undefined) return;
          setText(format(wallet.balance));
          measure();
        } catch (error) {
          log('read threw', error && error.message);
          setText('');
          measure();
        } finally { busy = false; }
      }

      const kick = () => { if (!disposed) void readBalance(); };

      // One interval per timer, ever: the access gate can be installed again
      // after it closes (remote access toggled), and a second setInterval would
      // overwrite the first handle and leak a timer that nothing can clear.
      function ensureMeasureTimer() {
        if (disposed || measureTimer) return;
        measureTimer = window.setInterval(measure, MEASURE_MS);
      }

      function startPolling() {
        if (disposed || gateInstalled) return;
        gateInstalled = true;
        log('starting poll');
        kick();
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = window.setInterval(kick, POLL_MS);
        ensureMeasureTimer();
      }

      ctx.effect(() => {
        document.body.appendChild(chip);
        log('chip mounted');
        measure();

        const onVisibility = () => { if (document.visibilityState === 'visible') kick(); };
        const onResize = () => measure();
        let observer = null;
        const onMutations = () => {
          if (idleTimer) clearTimeout(idleTimer);
          idleTimer = window.setTimeout(() => { idleTimer = 0; kick(); }, IDLE_MS);
        };
        if (typeof MutationObserver === 'function') {
          // The balance read only needs to know that the sidebar changed shape;
          // streaming text is not a reason to re-read the wallet. Watching the
          // sidebar (not the whole body) keeps transcript streaming out of it.
          observer = new MutationObserver(onMutations);
          observer.observe(sidebarHost(), { childList: true, subtree: true });
        }
        window.addEventListener('resize', onResize);
        document.addEventListener('visibilitychange', onVisibility);

        // Mirror the account plugin's gate: read only while the host allows it.
        const remoteAccess = service('remoteAccess');
        let gateDisposer = null;
        if (remoteAccess && typeof remoteAccess.whenAccess === 'function') {
          try {
            gateDisposer = remoteAccess.whenAccess('account/watch', () => {
              startPolling();
              return () => {
                gateInstalled = false;
                if (pollTimer) clearInterval(pollTimer);
                if (measureTimer) clearInterval(measureTimer);
                pollTimer = 0; measureTimer = 0;
              };
            });
            log('gate installed');
          } catch (error) {
            log('gate failed, polling anyway', error && error.message);
            startPolling();
          }
        } else {
          log('remoteAccess unavailable, polling directly');
          startPolling();
        }
        // The launcher geometry exists before any read settles.
        ensureMeasureTimer();

        return () => {
          disposed = true;
          if (pollTimer) clearInterval(pollTimer);
          if (measureTimer) clearInterval(measureTimer);
          if (idleTimer) clearTimeout(idleTimer);
          if (observer) observer.disconnect();
          if (typeof gateDisposer === 'function') { try { gateDisposer(); } catch { /* ignore */ } }
          window.removeEventListener('resize', onResize);
          document.removeEventListener('visibilitychange', onVisibility);
          chip.remove();
          log('disposed');
        };
      }, 'balance-chip: lifecycle');
    }
      return { apply };
    })());

