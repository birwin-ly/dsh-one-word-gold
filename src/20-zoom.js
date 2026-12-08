    // ===== zoom =====
    parts.push((() => {
      const SIDEBAR_ATTR = 'data-owg-zoom-sidebar';
      const STYLE_ID = 'dsh-one-word-gold-sidebar-zoom';
      const CHAT_STYLE_ID = 'dsh-one-word-gold-chat-zoom';
      const TOAST_ATTR = 'data-dsh-zoom-toast';
      const ZOOM_KEY = 'one-word-gold:zoom';
      const LEGACY_KEY = 'one-word-gold:chat-font';
      const TOAST_MS = 1600;
      const BASE_PX = 14;
      // At 100% the transcript keeps DSH's own font size (the Settings slider,
      // theme default 14px); the ladder multiplies that value instead of pinning
      // a hard-coded size, so changing the font in Settings always works.
      const FALLBACK_CHAT_PX = 14;
      const FALLBACK_CODE_PX = 11;
      // Browser-style ladder: Ctrl+= / Ctrl+- walk these steps, Ctrl+0 resets;
      // Ctrl+wheel walks the same steps.
      // Caps: sidebar 120%, conversation 150%, rail bubble 120%.
      const LADDER = [1, 1.1, 1.2, 1.25, 1.5];
      const SIDEBAR_MAX = 1.2;
      const CHAT_MAX = 1.5;
      const BUBBLE_MAX = 1.2;

      // The chat surface sizes its text from --dsh-content-font-size and derives
      // every markdown size (h1/h2/table/code) from the same variable, so the
      // ladder drives that one variable. The sidebar hard-codes 14px, so its
      // scale is the same ratio.
      const SIDEBAR_CSS = [
        `[${SIDEBAR_ATTR}] { font-size: calc(${BASE_PX}px * var(--owg-zoom, 1)) !important; }`,
        `[${SIDEBAR_ATTR}] ${DOM.sessionRow},`,
        `[${SIDEBAR_ATTR}] ${DOM.projectRow} { height: calc(32px * var(--owg-zoom, 1)) !important; }`,
        `[${SIDEBAR_ATTR}] ${DOM.meta} { font-size: calc(12px * var(--owg-zoom, 1)) !important; line-height: calc(20px * var(--owg-zoom, 1)) !important; }`,
        `[${SIDEBAR_ATTR}] ${DOM.time} { font-size: calc(10px * var(--owg-zoom, 1)) !important; line-height: calc(16px * var(--owg-zoom, 1)) !important; }`,
      ].join('\n');

      const log = (...args) => { try { console.info('[zoom]', ...args); } catch { /* ignore */ } };

      // 字体缩放总开关：模块常驻挂载，开关只决定是否生效。以前是整块
      // mount/unmount，设置页连点两次会在 fiber 卸载/重挂之间留下竞态，
      // 表现为「开关拨回去也放不大」；改成常驻 + 内部判定后不再有这一层。
      const enabled = () => flagOn('fontScale');

      function labelOf(ratio) {
        return `${Math.round(ratio * 100)}%`;
      }

      function nearestRatio(value) {
        let best = LADDER[0];
        let distance = Infinity;
        for (const step of LADDER) {
          const gap = Math.abs(step - value);
          if (gap < distance) { best = step; distance = gap; }
        }
        return best;
      }

      function storedRatio() {
        try {
          const stored = Number.parseFloat(localStorage.getItem(ZOOM_KEY));
          if (Number.isFinite(stored) && stored >= 1 && stored <= 2) return nearestRatio(stored);
        } catch { /* ignore */ }
        try {
          // Migrate the earlier Ctrl+wheel build, which stored a px size.
          const px = Number.parseFloat(localStorage.getItem(LEGACY_KEY));
          if (Number.isFinite(px) && px > 0) return nearestRatio(px / BASE_PX);
        } catch { /* ignore */ }
        return 1;
      }

      function themePx(name) {
        // DSH writes the theme values as inline variables on <body>; the inline
        // copy stays readable even while the plugin's !important rule wins the
        // cascade, so the Settings slider keeps driving the base size.
        try {
          const inline = document.body.style.getPropertyValue(name).trim();
          const inlinePx = Number.parseFloat(inline);
          if (Number.isFinite(inlinePx) && inlinePx > 0) return inlinePx;
        } catch { /* ignore */ }
        try {
          const rootValue = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
          const rootPx = Number.parseFloat(rootValue);
          if (Number.isFinite(rootPx) && rootPx > 0) return rootPx;
        } catch { /* ignore */ }
        if (document.getElementById(CHAT_STYLE_ID)) return null;
        try {
          const raw = window.getComputedStyle(document.body).getPropertyValue(name).trim();
          const parsed = Number.parseFloat(raw);
          if (Number.isFinite(parsed) && parsed > 0) return parsed;
        } catch { /* ignore */ }
        return null;
      }

      function chatBasePx() {
        return themePx('--dsh-content-font-size');
      }

      function chatCodePx() {
        return themePx('--dsh-code-font-size');
      }

      function chatStyle(px, codePx) {
        // 设置页「右侧阶梯不缩放」：不写正文缩放变量，撤掉旧覆盖。
        if (flagOn('stairNoScale')) {
          const stale = document.getElementById(CHAT_STYLE_ID);
          if (stale) stale.remove();
          return;
        }
        const existing = document.getElementById(CHAT_STYLE_ID);
        if (px === null || px === undefined) {
          if (existing) existing.remove();
          return;
        }
        let style = existing;
        if (!style) {
          style = document.createElement('style');
          style.id = CHAT_STYLE_ID;
          (document.head || document.documentElement).appendChild(style);
        }
        const code = Number.isFinite(codePx) && codePx > 0
          ? codePx
          : px * (FALLBACK_CODE_PX / FALLBACK_CHAT_PX);
        // Markdown sizes (h1/h2/table/code…) derive from --dsh-content-font-delta,
        // which itself derives from this variable, so one override scales all.
        style.textContent = `body { --dsh-content-font-size: ${px}px !important; --dsh-code-font-size: ${code}px !important; }`;
      }

      // The sidebar root has no stable data attribute: it is the smallest ancestor
      // that holds both the toggle button and the workspaces list.
      function sidebarRoot() {
        const toggle = document.querySelector('[data-sidebar-toggle]');
        const list = document.querySelector('[data-sidebar-list-area]');
        if (!toggle || !list) return null;
        let node = toggle;
        while (node && node !== document.body) {
          if (node.contains(list)) return node;
          node = node.parentElement;
        }
        return null;
      }

      function installStyle() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = SIDEBAR_CSS;
        (document.head || document.documentElement).appendChild(style);
      }

      // The toast hugs the title bar: measure the conversation tab strip (falling
      // back to the conversation region) and sit at its top edge, so the bubble
      // is as high as the content area allows without covering the tab labels.
      function tabAnchor() {
        const tabs = document.querySelector('[data-conversation-tabs]');
        if (tabs) {
          const rect = tabs.getBoundingClientRect();
          if (rect.width > 0) return { top: rect.top, line: rect.bottom, right: rect.right };
        }
        const region = document.querySelector('[data-conversation-region]');
        if (region) {
          const rect = region.getBoundingClientRect();
          if (rect.width > 0) return { top: rect.top, line: rect.top + 48, right: rect.right };
        }
        return null;
      }

      function toastElement() {
        let element = document.querySelector(`[${TOAST_ATTR}]`);
        if (element) return element;
        element = document.createElement('div');
        element.setAttribute(TOAST_ATTR, '');
        element.setAttribute('aria-hidden', 'true');
        element.style.cssText = [
          'position:fixed', 'top:64px', 'right:18px', 'left:auto',
          'transform:none', 'margin:0',
          'z-index:2147483647',
          'padding:5px 10px', 'border-radius:8px',
          'background:#ffffff', 'color:#6b7280',
          'border:1px solid rgba(15,23,42,.10)',
          'font-size:13px', 'font-weight:600', 'letter-spacing:.4px',
          'font-variant-numeric:tabular-nums',
          'pointer-events:none', 'opacity:0', 'transition:opacity .18s ease',
          'box-shadow:0 4px 12px rgba(15,23,42,.10)',
        ].join(';');
        document.body.appendChild(element);
        return element;
      }

      function placeBelowTabs(element) {
        // Top-right, against the title bar: the tab strip's top edge + 4px.
        // Clamp into the viewport so a short window can never push it off-screen.
        const anchor = tabAnchor();
        const wanted = anchor ? Math.round(anchor.top + 4) : 48;
        const ceiling = Math.max(8, window.innerHeight - 48);
        const top = Math.min(Math.max(wanted, 8), ceiling);
        element.style.top = `${top}px`;
        element.style.left = 'auto';
        element.style.right = '12px';
        element.style.transform = 'none';
      }

      let lastRoot = null;
      let lastScale = -1;

      function apply(ctx) {
        let disposed = false;
        let frame = 0;
        let toastTimer = 0;
        let basePx = 0;
        let codeBasePx = 0;
        let appliedKey = '';
        let ratio = storedRatio();

        // Inside apply() on purpose: it reads `ratio`. At module scope this was
        // line 972's `ReferenceError: ratio is not defined`, which took the
        // whole zoom section down as soon as the sidebar root existed.
        function syncSidebar() {
          const root = sidebarRoot();
          if (!root) return;
          // 总开关关闭或「侧边栏不缩放」：撤掉缩放标记，会话列表保持原始字号。
          if (!enabled() || flagOn('sidebarNoScale')) {
            if (lastRoot && lastRoot.hasAttribute(SIDEBAR_ATTR)) lastRoot.removeAttribute(SIDEBAR_ATTR);
            if (root.hasAttribute(SIDEBAR_ATTR)) root.removeAttribute(SIDEBAR_ATTR);
            lastRoot = null;
            lastScale = -1;
            return;
          }
          // The ratio is the source of truth here; reading --owg-zoom back from
          // computed style forced a style recalculation on every animation frame.
          const value = Math.min(ratio, SIDEBAR_MAX);
          if (root === lastRoot && value === lastScale) return;
          lastRoot = root;
          lastScale = value;
          root.setAttribute(SIDEBAR_ATTR, '');
        }

        // The ladder multiplies whatever DSH's font setting currently is. Read it
        // again on demand: the Settings slider may have moved since the last zoom.
        function refreshBase() {
          const content = chatBasePx();
          const code = chatCodePx();
          if (content) basePx = content;
          if (!basePx) basePx = FALLBACK_CHAT_PX;
          if (code) codeBasePx = code;
          if (!codeBasePx) codeBasePx = Math.round(basePx * (FALLBACK_CODE_PX / FALLBACK_CHAT_PX));
        }

        // One place turns (ratio, theme px, sub-flags) into the chat style. It
        // re-runs whenever the theme value or a sub-toggle changes, so flipping
        // a switch in Settings takes effect immediately instead of waiting for
        // the next wheel step. The key keeps repeated mutation ticks from
        // rewriting the <style> element while nothing actually changed.
        function applyChat() {
          if (!enabled()) {
            if (appliedKey !== 'off') {
              appliedKey = 'off';
              chatStyle(null);
              document.body.style.removeProperty('--owg-zoom');
              document.body.style.removeProperty('--owg-chat-zoom');
              document.body.style.removeProperty('--owg-bubble-zoom');
            }
            return;
          }
          if (ratio <= 1) {
            if (appliedKey !== 'theme') {
              appliedKey = 'theme';
              chatStyle(null);
            }
            return;
          }
          refreshBase();
          const scale = Math.min(ratio, CHAT_MAX);
          const px = Math.round(basePx * scale * 100) / 100;
          const code = Math.round(codeBasePx * scale * 100) / 100;
          const key = `${px}|${code}|${flagOn('stairNoScale') ? 'off' : 'on'}`;
          if (key === appliedKey) return;
          appliedKey = key;
          chatStyle(px, code);
        }

        const schedule = () => {
          if (disposed || frame) return;
          frame = window.requestAnimationFrame(() => {
            frame = 0;
            if (disposed) return;
            syncSidebar();
            // DSH can change its font size while a zoom override is applied;
            // re-read the theme value and re-scale so the setting keeps driving
            // the base size instead of being frozen at the previous value.
            applyChat();
          });
        };

        function announce(text) {
          const element = toastElement();
          if (!element.isConnected) document.body.appendChild(element);
          element.textContent = text;
          // The bubble is an indicator, not a zoomed surface: it keeps its own
          // fixed size (13px) at every ladder step.
          element.style.fontSize = '13px';
          element.style.padding = '5px 10px';
          element.style.borderRadius = '8px';
          placeBelowTabs(element);
          element.style.opacity = '1';
          window.clearTimeout(toastTimer);
          toastTimer = window.setTimeout(() => {
            try { element.style.opacity = '0'; } catch { /* ignore */ }
          }, TOAST_MS);
        }

        function zoomTo(next, speak) {
          ratio = nearestRatio(next);
          try { localStorage.setItem(ZOOM_KEY, String(ratio)); } catch { /* ignore */ }
          // 总开关关闭时只记住档位，不写任何缩放/气泡：
          if (!enabled()) { applyChat(); syncSidebar(); return; }
          // Conversation text may grow to 150%; the sidebar and the rail bubble stop
          // at 120% so the chrome never gets in the way of the transcript.
          const sidebar = Math.min(ratio, SIDEBAR_MAX);
          document.body.style.setProperty('--owg-zoom', String(sidebar));
          document.body.style.setProperty('--owg-chat-zoom', String(Math.min(ratio, CHAT_MAX)));
          document.body.style.setProperty('--owg-bubble-zoom', String(Math.min(ratio, BUBBLE_MAX)));
          applyChat();
          syncSidebar();
          if (speak) announce(labelOf(ratio));
          log('ratio ->', ratio, 'base ->', basePx, 'style ->', appliedKey || 'theme', 'sidebar ->', sidebar);
        }

        function step(direction, speak) {
          const index = LADDER.indexOf(ratio);
          const next = LADDER[Math.min(LADDER.length - 1, Math.max(0, index + direction))];
          if (next === ratio) { if (speak) announce(labelOf(ratio)); return; }
          zoomTo(next, speak);
        }

        // Ctrl+Tab cycles Sessions inside the current workspace group. Sidebar rows
        // are buttons; clicking the neighbour lets DSH's own router handle the
        // switch, so the plugin never touches Session state directly.
        // CSS-module class names carry a per-build hash (`wnFoaW_sessionRow`,
        // and something else after an upgrade), so match on the stable suffix
        // instead of the full literal. Archived rows additionally expose
        // `aria-description` (Rows.tsx sets it only for archived rows), which
        // survives a hash change too.
        function hasRowClass(element, suffix) {
          const classes = element.classList;
          for (let index = 0; index < classes.length; index += 1) {
            const name = classes[index];
            if (name === suffix || name.endsWith(`_${suffix}`)) return true;
          }
          return false;
        }

        function isArchivedRow(element) {
          return hasRowClass(element, 'archived') || element.hasAttribute('aria-description');
        }

        function sessionRowsInGroup() {
          // Archived sessions stay in the tree (the sidebar can show them), but
          // Ctrl+Tab is for the live list: skip archived rows so the cycle never
          // lands on a conversation that is parked away.
          const flat = [...document.querySelectorAll(`[role="treeitem"], ${DOM.sessionRow}, ${DOM.projectRow}`)]
            .filter((element) => element.offsetParent !== null)
            .filter((element) => !isArchivedRow(element));
          const active = flat.findIndex((element) => hasRowClass(element, 'sessionRow')
            && (hasRowClass(element, 'selected') || element.getAttribute('aria-current') === 'true'));
          if (active < 0) return [];
          let start = active;
          while (start > 0 && !hasRowClass(flat[start - 1], 'projectRow')) start -= 1;
          let end = active;
          while (end + 1 < flat.length && !hasRowClass(flat[end + 1], 'projectRow')) end += 1;
          return flat.slice(start, end + 1).filter((element) => hasRowClass(element, 'sessionRow'));
        }

        function cycleSession(direction) {
          const rows = sessionRowsInGroup();
          if (rows.length < 2) return false;
          const active = rows.findIndex((element) => hasRowClass(element, 'selected')
            || element.getAttribute('aria-current') === 'true');
          const index = active < 0 ? 0 : active;
          const target = rows[(index + direction + rows.length) % rows.length];
          if (!target) return false;
          target.click();
          return true;
        }

        // Wheel over the turn rail jumps to the neighbouring user command. The rail
        // is the vertical strip of right-aligned buttons carrying data-index; the
        // active turn is marked with aria-current, and clicking a dot is exactly
        // what DSH's turn navigator does.
        function railDots() {
          const scope = transcriptScroller() || document;
          return [...scope.querySelectorAll('button[data-index]')].filter((button) => {
            const rect = button.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && rect.right > window.innerWidth - 160;
          });
        }

        let lastRailWheelAt = 0;
        function railWheel(event) {
          // Cheap reject before touching the DOM: the rail hugs the right edge.
          if (event.clientX < window.innerWidth - 200) return false;
          const dots = railDots();
          if (dots.length === 0) return false;
          let left = Infinity;
          let right = -Infinity;
          let top = Infinity;
          let bottom = -Infinity;
          for (const dot of dots) {
            const rect = dot.getBoundingClientRect();
            left = Math.min(left, rect.left);
            right = Math.max(right, rect.right);
            top = Math.min(top, rect.top);
            bottom = Math.max(bottom, rect.bottom);
          }
          const x = event.clientX;
          const y = event.clientY;
          if (x < left - 30 || x > right + 30 || y < top - 30 || y > bottom + 30) return false;
          event.preventDefault();
          const now = Date.now();
          if (now - lastRailWheelAt < 100) return true;
          lastRailWheelAt = now;
          const direction = event.deltaY > 0 ? 1 : -1;
          const active = dots.findIndex((dot) => dot.getAttribute('aria-current') === 'true');
          const index = active < 0 ? (direction > 0 ? -1 : dots.length) : active;
          const target = dots[index + direction];
          if (target) target.click();
          return true;
        }

        const onKeyDown = (event) => {
          if (disposed || event.defaultPrevented) return;
          if (event.key === 'Tab' && event.ctrlKey && !event.metaKey && !event.altKey) {
            if (cycleSession(event.shiftKey ? -1 : 1)) {
              event.preventDefault();
              event.stopImmediatePropagation();
            }
            return;
          }
          // 总开关关闭：Ctrl+Tab 仍归页面控制，缩放快捷键不再响应。
          if (!enabled()) return;
          if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
          const key = event.key;
          const isPlus = key === '+' || key === '=' || key === 'Add'
            || event.code === 'Equal' || event.code === 'NumpadAdd';
          const isMinus = key === '-' || key === '_' || key === 'Subtract'
            || event.code === 'Minus' || event.code === 'NumpadSubtract';
          if (isPlus || isMinus) {
            event.preventDefault();
            event.stopPropagation();
            step(isPlus ? 1 : -1, true);
            return;
          }
          if (key === '0' || event.code === 'Digit0' || event.code === 'Numpad0') {
            event.preventDefault();
            event.stopPropagation();
            if (ratio === 1) { announce('100%'); return; }
            zoomTo(1, true);
          }
        };

        let lastWheelAt = 0;
        const onWheel = (event) => {
          if (disposed || event.defaultPrevented) return;
          if (event.ctrlKey && !event.metaKey && !event.altKey) {
            if (!enabled()) return;
            event.preventDefault();
            const now = Date.now();
            if (now - lastWheelAt < 60) return;
            lastWheelAt = now;
            step(event.deltaY < 0 ? 1 : -1, true);
            return;
          }
          if (!event.metaKey && !event.altKey) railWheel(event);
        };

        return ctx.effect(() => {
          installStyle();
          refreshBase();
          zoomTo(ratio, false);

          window.addEventListener('keydown', onKeyDown, { capture: true });
          window.addEventListener('wheel', onWheel, { passive: false, capture: true });
          window.addEventListener('resize', schedule);
          document.addEventListener('visibilitychange', schedule);

          // 总开关/子开关改变时立刻重算，不必刷新页面。
          const offFlags = onFlags(() => {
            lastRoot = null;
            lastScale = -1;
            // Force the next applyChat() to rewrite the style even when the
            // pixel value is unchanged: turning 「右侧阶梯不缩放」 back off has
            // to restore the override, not sit on the previous key.
            appliedKey = '';
            if (enabled()) zoomTo(ratio, false);
            else { applyChat(); syncSidebar(); }
          });

          let observer = null;
          let styleObserver = null;
          let reattach = () => {};
          if (typeof MutationObserver === 'function') {
            // Three watches, each on the narrowest node that can actually change
            // what we measure:
            //   • transcript host — new/removed content (not the whole body)
            //   • <body>/<html> style — the theme font size lives there, and an
            //     attributeFilter keeps inline styles in the transcript from
            //     waking this callback
            observer = new MutationObserver(() => {
              reattach();
              schedule();
            });
            reattach = observeTranscript(observer, { childList: true, subtree: true });
            styleObserver = new MutationObserver(schedule);
            const styleOptions = { attributes: true, attributeFilter: ['style'] };
            styleObserver.observe(document.body, styleOptions);
            styleObserver.observe(document.documentElement, styleOptions);
          }

          return () => {
            disposed = true;
            if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
            window.clearTimeout(toastTimer);
            window.removeEventListener('keydown', onKeyDown, { capture: true });
            window.removeEventListener('wheel', onWheel, { capture: true });
            window.removeEventListener('resize', schedule);
            document.removeEventListener('visibilitychange', schedule);
            if (observer) observer.disconnect();
            if (styleObserver) styleObserver.disconnect();
            offFlags();
            const style = document.getElementById(STYLE_ID);
            if (style) style.remove();
            chatStyle(null);
            const element = document.querySelector(`[${TOAST_ATTR}]`);
            if (element) element.remove();
            document.body.style.removeProperty('--owg-zoom');
            document.body.style.removeProperty('--owg-chat-zoom');
            document.body.style.removeProperty('--owg-bubble-zoom');
            const root = sidebarRoot();
            if (root) {
              root.removeAttribute(SIDEBAR_ATTR);
              root.style.removeProperty('--owg-zoom');
            }
            lastRoot = null;
            lastScale = -1;
            log('disposed');
          };
        }, 'zoom: lifecycle');
      }

      return { apply };
    })());

