    // ===== search =====
    // ── 会话滚动容器：全插件唯一的查找逻辑 ─────────────────────────────────
    // 优先用 [data-conversation-scroll]；结构变动时退回「从消息节点向上找
    // overflow-y: auto/scroll 的祖先」。这套判断以前在四个地方各写一遍，条件
    // 还不一致（有的要求可滚动、有的不要求），改一处很容易漏掉另外三处。
    function transcriptScroller(options) {
      const settings = options || {};
      const explicit = document.querySelector(DOM.scroller);
      if (explicit) {
        if (settings.scrollable === false) return explicit;
        if (explicit.scrollHeight > explicit.clientHeight + 4) return explicit;
      }
      const anchor = document.querySelector('[data-message-id], [data-turn-id]');
      let node = anchor;
      while (node && node !== document.body) {
        const style = window.getComputedStyle(node);
        const overflow = style.overflowY;
        if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 8) return node;
        node = node.parentElement;
      }
      // 会话很短、压根不需要滚动时，[data-conversation-scroll] 仍然是正确的作用域。
      return explicit || null;
    }

    const scroller = () => transcriptScroller();

    // ── 观察根：别一上来就盯 document.body ─────────────────────────────────
    // 会话内容容器在会话切换时是复用的（只换 data-conversation-session 属性），
    // 所以拿它当观察根既稳定又比 body 小得多；流式输出时回调不会被侧栏、设置
    // 面板之类的无关改动唤醒。
    function transcriptHost() {
      return document.querySelector(DOM.conversation)
        || document.querySelector(DOM.scroller)
        || document.body;
    }

    // 侧边栏容器：页面上带 data-slot="sidebar"，拿不到就退回 body（只在极早期
    // 出现，那时观察 body 也不会漏事件）。
    function sidebarHost() {
      return document.querySelector('[data-slot="sidebar"]') || document.body;
    }

    // 把观察器挂到 transcriptHost() 上；挂载时容器还没渲染就退回 body，
    // 并在每次回调里重新比对一次，容器出现后自动改挂过去。
    function observeTranscript(observer, options) {
      let target = null;
      const attach = () => {
        const next = transcriptHost();
        if (next === target) return;
        target = next;
        observer.disconnect();
        observer.observe(next, options);
      };
      attach();
      return attach;
    }

    // ── DOM 契约 ─────────────────────────────────────────────────────────
    // DSH 的 CSS Module 类名带构建哈希（如 wnFoaW_sessionRow），升级后可能变。
    // 全插件只用这一份选择器表：改这里一处就够，同时启动时自检一次，不匹配会
    // 写进 client-error.log，而不是让功能静默失效。
    const DOM = {
      scroller: '[data-conversation-scroll]',
      conversation: '[data-conversation-content]',
      chatTurn: '[data-chat-turn]',
      sessionRow: '[class*="_sessionRow"]',
      projectRow: '[class*="_projectRow"]',
      meta: '[class*="_meta"]',
      time: '[class*="_time"]',
      sidebar: '[data-slot="sidebar"]',
      settingsDialog: '[data-shortcut-modal="settings"]',
    };

    // 启动自检：把每个契约选择器的命中数报一次。数量为 0 不一定是坏了（比如
    // 还没有会话时就没有 sessionRow），所以只在有缺失时记一条，附带全部计数，
    // 便于区分「当前没有数据」和「DSH 改了类名」。
    function checkDomContract() {
      const counts = {};
      let missing = 0;
      for (const name of Object.keys(DOM)) {
        let count = 0;
        try { count = document.querySelectorAll(DOM[name]).length; } catch { count = -1; }
        counts[name] = count;
        if (count === 0) missing += 1;
      }
      if (missing > 0) {
        try {
          const message = JSON.stringify({ counts, lang: document.documentElement.lang || '' });
          fetch('/one-word-gold/client-error?where=dom-contract&message=' + encodeURIComponent(message)).catch(() => {});
        } catch { /* diagnostics must never throw */ }
      }
      return counts;
    }

    part('search', (() => {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
    const {
      Button, Tooltip,
      IconSearchOutlineRegular, IconChevronUpOutlineRegular, IconChevronDownOutlineRegular, IconCloseOutlineRegular,
    } = primitives;

    const h = React.createElement;
    const { useSyncExternalStore } = React;

    const NS = 'conversationSearch';
    const ALL_HIGHLIGHT = 'dsh-conv-search-all';
    const CUR_HIGHLIGHT = 'dsh-conv-search-current';
    const MAX_MATCHES = 500;
    const STYLE_ID = 'dsh-conv-search-style';

    // ── shared state ────────────────────────────────────────────────────────
    const state = {
      open: false,
      sessionId: undefined,
      anchor: null,
      query: '',
      index: 0,
      count: 0,
      serverTotal: 0,
      truncated: false,
      scopeMissing: false,
      matches: [],
    };
    const listeners = new Set();
    const emit = () => { for (const listener of listeners) { try { listener(); } catch { /* ignore */ } } };
    const subscribe = (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
    // useSyncExternalStore compares snapshots with Object.is: returning the mutable
    // state object would look unchanged and React would skip every re-render, so each
    // update publishes a fresh copy.
    let current = { ...state };
    const snapshot = () => current;
    const update = (patch) => {
      Object.assign(state, patch);
      current = { ...state };
      emit();
    };

    // ── transcript index (cached per scroller, invalidated on mutation) ─────
    let cacheRoot = null;
    let cacheTurns = [];
    let cacheDirty = true;
    const markDirty = () => { cacheDirty = true; };

    function turnsOf(root) {
      if (root === cacheRoot && !cacheDirty) return cacheTurns;
      const turns = [];
      const rows = root.querySelectorAll('[data-chat-turn]');
      const list = rows.length > 0 ? Array.from(rows) : [root];
      const visible = (element) => {
        // Fast path: a text node in normal flow has an offset parent. Only
        // elements without one (display:none, position:fixed, or <body>) need
        // the more expensive rect lookup. This keeps the per-node cost near
        // zero on large transcripts, which is what let typing feel laggy.
        if (element.offsetParent !== null) return true;
        try { return element.getClientRects().length > 0; } catch { return true; }
      };
      for (const row of list) {
        const segs = [];
        let text = '';
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT, null);
        let node;
        while ((node = walker.nextNode()) !== null) {
          const parent = node.parentElement;
          if (!parent) continue;
          const tag = parent.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') continue;
          const value = node.nodeValue;
          if (!value || value.trim() === '') continue;
          // Collapsed tool output and clipped blocks keep their text in the DOM
          // but paint nothing: counting them made the hit counter disagree with
          // the visible highlights.
          if (!visible(parent)) continue;
          segs.push({ node, start: text.length, end: text.length + value.length });
          text += value;
        }
        if (text.trim() !== '') turns.push({ el: row, text, segs });
      }
      cacheRoot = root;
      cacheTurns = turns;
      cacheDirty = false;
      return turns;
    }

    function rangesFor(turn, start, end) {
      const ranges = [];
      for (const seg of turn.segs) {
        const from = Math.max(start, seg.start);
        const to = Math.min(end, seg.end);
        if (from >= to) continue;
        const range = document.createRange();
        range.setStart(seg.node, from - seg.start);
        range.setEnd(seg.node, to - seg.start);
        try { if (range.getClientRects().length === 0) continue; } catch { /* keep */ }
        ranges.push(range);
      }
      return ranges;
    }

    function supportsHighlight() {
      return typeof Highlight !== 'undefined' && typeof CSS !== 'undefined' && CSS.highlights !== undefined;
    }

    function clearHighlights() {
      if (!supportsHighlight()) return;
      CSS.highlights.delete(ALL_HIGHLIGHT);
      CSS.highlights.delete(CUR_HIGHLIGHT);
    }

    function paint(matches, active) {
      if (!supportsHighlight()) return;
      const all = [];
      for (const match of matches) for (const range of match.ranges) all.push(range);
      const current = matches[active] ? matches[active].ranges : [];
      CSS.highlights.set(ALL_HIGHLIGHT, new Highlight(...all));
      CSS.highlights.set(CUR_HIGHLIGHT, new Highlight(...current));
    }

    function computeMatches(query) {
      const root = scroller();
      if (!root) return { matches: [], truncated: false, scopeMissing: true };
      const needle = query.trim().toLowerCase();
      if (needle === '') return { matches: [], truncated: false, scopeMissing: false };
      const matches = [];
      let truncated = false;
      for (const turn of turnsOf(root)) {
        const haystack = turn.text.toLowerCase();
        let from = 0;
        let at;
        while ((at = haystack.indexOf(needle, from)) !== -1) {
          const ranges = rangesFor(turn, at, at + needle.length);
          if (ranges.length > 0) matches.push({ ranges, el: turn.el });
          from = at + needle.length;
          if (matches.length >= MAX_MATCHES) { truncated = true; break; }
        }
        if (truncated) break;
      }
      return { matches, truncated, scopeMissing: false };
    }

    function reveal(match) {
      if (!match || !match.el) return;
      const reduced = typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try { match.el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
      catch { try { match.el.scrollIntoView(); } catch { /* ignore */ } }
    }

    function runSearch(query, keepIndex, shouldReveal = true) {
      const result = computeMatches(query);
      const index = keepIndex && state.index < result.matches.length ? state.index : 0;
      update({ ...result, count: result.matches.length, index });
      paint(result.matches, index);
      if (shouldReveal) reveal(result.matches[index]);
    }

    let searchTimer = 0;
    function scheduleSearch(query) {
      // Update the controlled input immediately (cheap) so no keystroke is
      // ever replayed or lost; the expensive DOM scan is deferred. Running the
      // full scan in the same tick blocked the main thread long enough that a
      // fast typist's next character landed on a stale value and was eaten.
      update({ query });
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => { searchTimer = 0; runSearch(query, false, false); }, 60);
      fetchServerTotal(query);
    }

    let totalTimer = 0;
    let totalGeneration = 0;
    function fetchServerTotal(query) {
      const needle = query.trim();
      if (needle === '') {
        update({ serverTotal: 0 });
        return;
      }
      const sessionId = state.sessionId;
      if (!sessionId) return;
      const generation = ++totalGeneration;
      if (totalTimer) clearTimeout(totalTimer);
      totalTimer = window.setTimeout(() => {
        totalTimer = 0;
        fetch(`/one-word-gold/search?session=${encodeURIComponent(sessionId)}&q=${encodeURIComponent(needle)}`, { cache: 'no-store' })
          .then((response) => (response.ok ? response.json() : null))
          .then((data) => {
            if (data && data.ok && generation === totalGeneration) update({ serverTotal: data.total || 0 });
          })
          .catch(() => { /* server count is a hint, not a gate */ });
      }, 140);
    }

    function openSearch(sessionId, rect) {
      update({
        open: true, sessionId, query: '', index: 0, count: 0, serverTotal: 0, matches: [], truncated: false, scopeMissing: false,
        anchor: rect
          ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
          : state.anchor,
      });
      clearHighlights();
      window.setTimeout(() => {
        const input = document.querySelector('[data-conv-search-input]');
        if (input) { input.focus(); input.select?.(); }
      }, 0);
    }

    function closeSearch() {
      if (searchTimer) { clearTimeout(searchTimer); searchTimer = 0; }
      if (totalTimer) { clearTimeout(totalTimer); totalTimer = 0; }
      clearHighlights();
      update({ open: false, query: '', count: 0, serverTotal: 0, matches: [], index: 0, truncated: false, scopeMissing: false });
    }

    function step(delta) {
      if (state.count === 0) return;
      jumpHalfPage(delta);
    }

    // Both the wheel and the arrow buttons move the view by half a page, then
    // land on the first hit at or past that point. Picking the next hit in
    // document order made neighbouring hits look like a no-op; picking by
    // position matches what "jump half a page" should mean.
    function jumpHalfPage(direction) {
      const sc = scroller();
      if (!sc || state.count === 0) return;
      const half = Math.max(160, Math.round(sc.clientHeight * 0.5));
      const targetTop = sc.scrollTop + direction * half;
      const positions = state.matches.map((match) => {
        const range = match.ranges[0];
        if (!range) return Number.POSITIVE_INFINITY;
        const rect = range.getBoundingClientRect();
        return rect.top + sc.scrollTop;
      });
      let picked = -1;
      if (direction > 0) {
        for (let i = 0; i < positions.length; i += 1) {
          if (positions[i] >= targetTop) { picked = i; break; }
        }
        if (picked === -1) picked = positions.length - 1;
      } else {
        for (let i = positions.length - 1; i >= 0; i -= 1) {
          if (positions[i] <= targetTop) { picked = i; break; }
        }
        if (picked === -1) picked = 0;
      }
      const y = positions[picked];
      const top = Number.isFinite(y)
        ? Math.max(0, y - Math.round(sc.clientHeight * (direction > 0 ? 0.3 : 0.6)))
        : targetTop;
      sc.scrollTo({ top, behavior: 'smooth' });
      update({ index: picked });
      paint(state.matches, picked);
    }

    // ── components ──────────────────────────────────────────────────────────
    // The finder is built into the header row: the field opens immediately to
    // the left of its icon, inside the same utility cluster, so it never floats
    // over the transcript and never needs anchor geometry.
    function SearchButton(props) {
      const current = useSyncExternalStore(subscribe, snapshot, snapshot);
      const label = t('search.label');
      return h(React.Fragment, null,
        current.open ? h(SearchField, {}) : null,
        h(Tooltip, { label, side: 'bottom', align: 'end', portal: true },
          h(Button, {
            size: 'sm',
            icon: h(IconSearchOutlineRegular, { size: 15 }),
            'aria-label': label,
            'aria-haspopup': 'dialog',
            'aria-expanded': current.open ? 'true' : 'false',
            'data-conv-search-button': '',
            style: { color: 'var(--dsw-alias-label-secondary)', width: 28, padding: 0, flex: 'none' },
            onPointerDown: (event) => { event.stopPropagation(); },
            onClick: (event) => {
              event.stopPropagation();
              if (state.open) closeSearch();
              else openSearch(props.sessionId, null);
            },
          })));
    }

    function IconButton({ label, icon, onClick, disabled }) {
      return h('button', {
        type: 'button',
        'aria-label': label,
        title: label,
        disabled,
        className: 'dsh-conv-search-icon',
        onMouseDown: (event) => { event.preventDefault(); },
        onClick,
      }, icon);
    }

    // Inline field: no portal, no fixed positioning. It shares the header row
    // with the icon, so opening it pushes the row instead of covering the chat.
    function SearchField() {
      const current = useSyncExternalStore(subscribe, snapshot, snapshot);
      const inputRef = React.useRef(null);

      React.useEffect(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, []);

      const total = current.serverTotal > 0 ? current.serverTotal : current.count;
      const status = current.count > 0
        ? t('search.count', { n: current.index + 1, total })
        : (current.scopeMissing ? t('search.scopeMissing') : (current.query.trim() ? t('search.empty') : ''));
      const partial = current.serverTotal > 0 && current.serverTotal > current.count
        ? t('search.partial', { loaded: current.count, total: current.serverTotal })
        : null;

      return h('div', {
        className: 'dsh-conv-search-inline',
        role: 'search',
        'aria-label': t('search.label'),
        'data-conv-search-panel': '',
        title: partial || undefined,
        onPointerDown: (event) => { event.stopPropagation(); },
      },
      h(IconSearchOutlineRegular, { size: 14, className: 'dsh-conv-search-glyph' }),
      h('input', {
        ref: inputRef,
        type: 'text',
        className: 'dsh-conv-search-input',
        'data-conv-search-input': '',
        placeholder: t('search.placeholder'),
        value: current.query,
        spellCheck: false,
        autoComplete: 'off',
        'aria-label': t('search.placeholder'),
        onInput: (event) => scheduleSearch(event.currentTarget.value),
        onKeyDown: (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            step(event.shiftKey ? -1 : 1);
          } else if (event.key === 'Escape') {
            event.preventDefault();
            closeSearch();
          }
        },
      }),
      h('span', { className: 'dsh-conv-search-status', 'aria-live': 'polite' }, status),
      h(IconButton, { label: t('search.previous'), icon: h(IconChevronUpOutlineRegular, { size: 14 }), disabled: current.count === 0, onClick: () => step(-1) }),
      h(IconButton, { label: t('search.next'), icon: h(IconChevronDownOutlineRegular, { size: 14 }), disabled: current.count === 0, onClick: () => step(1) }),
      h(IconButton, { label: t('search.close'), icon: h(IconCloseOutlineRegular, { size: 14 }), onClick: closeSearch }),
      current.truncated ? h('span', { className: 'dsh-conv-search-hint' }, '…') : null);
    }

    // ── plugin ─────────────────────────────────────────────────────────────
    function apply(ctx) {
      // Panel styles: own <style>, removed with the plugin.
      ctx.effect(() => {
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = [
          '::highlight(' + ALL_HIGHLIGHT + '){background-color:rgba(255,196,0,.35);}',
          '::highlight(' + CUR_HIGHLIGHT + '){background-color:rgba(255,150,0,.65);color:inherit;}',
          '.dsh-conv-search-inline{display:flex;align-items:center;gap:4px;align-self:center;height:28px;max-width:340px;padding:0 4px 0 8px;margin-right:2px;border-radius:8px;box-sizing:border-box;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));color:var(--dsw-alias-label-primary,#e8e8e8);font-size:12px;}',
          '.dsh-conv-search-inline:focus-within{border-color:var(--dsw-alias-border-l1,rgba(255,255,255,.24));}',
          '.dsh-conv-search-row{display:flex;align-items:center;gap:6px;}',
          '.dsh-conv-search-glyph{flex:none;color:var(--dsw-alias-label-tertiary,#9aa0a6);}',
          '.dsh-conv-search-input{flex:1;min-width:0;width:130px;padding:2px 4px;border:none;outline:none;background:transparent;color:inherit;font:inherit;}',
          '.dsh-conv-search-input::placeholder{color:var(--dsw-alias-label-tertiary,#9aa0a6);}',
          '.dsh-conv-search-status{flex:none;min-width:44px;text-align:right;color:var(--dsw-alias-label-secondary,#b6b6b6);font-variant-numeric:tabular-nums;font-size:12px;}',
          '.dsh-conv-search-icon{flex:none;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary,#b6b6b6);cursor:pointer;}',
          '.dsh-conv-search-icon:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.18));color:var(--dsw-alias-label-primary,#e8e8e8);}',
          '.dsh-conv-search-icon:disabled{opacity:.4;cursor:default;background:transparent;}',
          '.dsh-conv-search-hint{flex:none;color:var(--dsw-alias-label-tertiary,#9aa0a6);font-size:12px;padding:0 2px;}',
        ].join('\n');
        document.head.appendChild(style);
        return () => { style.remove(); clearHighlights(); };
      }, 'conversation-search: styles');

      // Header entry: last utility, so it renders immediately left of "more actions".
      // The panel travels with this component through a portal, so no second slot.
      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'conversation-search',
        order: 100,
        locale: NS,
      }, SearchButton));

      ctx.effect(() => {
        const onKeyDown = (event) => {
          // While the finder is open, PageUp/PageDown page the transcript even
          // though the caret sits in the search field.
          if (state.open && (event.key === 'PageDown' || event.key === 'PageUp') && !event.altKey && !event.ctrlKey && !event.metaKey) {
            const sc = scroller();
            if (sc) {
              event.preventDefault();
              event.stopPropagation();
              sc.scrollBy({
                top: (event.key === 'PageDown' ? 1 : -1) * Math.round(sc.clientHeight * 0.85),
                behavior: 'smooth',
              });
              return;
            }
          }
          if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
          if (event.key !== 'f' && event.key !== 'F') return;
          if (!scroller()) return;
          event.preventDefault();
          if (state.open) {
            const input = document.querySelector('[data-conv-search-input]');
            if (input) { input.focus(); input.select?.(); }
            return;
          }
          const button = document.querySelector('[data-conv-search-button]');
          openSearch(state.sessionId, button ? button.getBoundingClientRect() : null);
        };
        // Mouse wheel steps through hits while the panel is open, so the page
        // itself does not scroll underneath the reader.
        let wheelAt = 0;
        const onWheel = (event) => {
          if (!state.open || state.count === 0) return;
          // Leave Ctrl/⌘ + wheel to the zoom part.
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          if (Math.abs(event.deltaY) < 4) return;
          const target = event.target;
          if (target instanceof Element && target.closest('[data-conv-search-panel]')) return;
          const sc = scroller();
          if (!sc) return;
          event.preventDefault();
          const now = Date.now();
          if (now - wheelAt < 120) return;
          wheelAt = now;
          // One notch moves half a page, so hits that sit close together still
          // produce a visible jump instead of a few pixels.
          jumpHalfPage(event.deltaY > 0 ? 1 : -1);
        };
        const onPointerDown = (event) => {
          if (!state.open) return;
          // Once the query has characters, clicking elsewhere must not dismiss
          // the panel; only the close button, Escape or Ctrl+F do that.
          if (state.query.trim() !== '') return;
          const target = event.target;
          if (!(target instanceof Element)) return;
          if (target.closest('[data-conv-search-panel]') || target.closest('[data-conv-search-button]')) return;
          closeSearch();
        };
        let observerTimer = 0;
        let reattach = () => {};
        const onMutations = (mutations) => {
          // 容器可能刚被换掉，先确保观察器挂在当前的会话内容容器上。
          reattach();
          // Typing in the search panel and its own re-renders also land here
          // (the panel is a portal on <body>): ignore them, or every keystroke
          // would invalidate the transcript index and re-scan the whole list.
          const relevant = mutations.some((mutation) => {
            const target = mutation.target;
            return target instanceof Element && target.closest('[data-conv-search-panel]') === null;
          });
          if (!relevant) return;
          if (observerTimer) return;
          observerTimer = window.setTimeout(() => {
            observerTimer = 0;
            markDirty();
            if (state.open && state.query.trim() !== '') runSearch(state.query, true, false);
          }, 180);
        };
        const observer = typeof MutationObserver === 'function'
          ? new MutationObserver(onMutations)
          : null;

        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('wheel', onWheel, { passive: false, capture: true });
        document.addEventListener('pointerdown', onPointerDown, true);
        // 只盯会话内容，不盯整棵 body。
        if (observer) reattach = observeTranscript(observer, { childList: true, subtree: true, characterData: true });

        // A virtualized transcript re-creates text nodes while scrolling, so
        // ranges painted earlier die with them. Repaint after the scroll rests.
        let scrollTimer = 0;
        const onScroll = () => {
          if (!state.open || state.query.trim() === '') return;
          if (scrollTimer) return;
          scrollTimer = window.setTimeout(() => {
            scrollTimer = 0;
            runSearch(state.query, true, false);
          }, 180);
        };
        window.addEventListener('scroll', onScroll, { capture: true, passive: true });

        return () => {
          window.removeEventListener('keydown', onKeyDown, true);
          window.removeEventListener('wheel', onWheel, { capture: true });
          window.removeEventListener('scroll', onScroll, { capture: true });
          document.removeEventListener('pointerdown', onPointerDown, true);
          if (observer) observer.disconnect();
          if (observerTimer) clearTimeout(observerTimer);
          if (scrollTimer) clearTimeout(scrollTimer);
          if (searchTimer) clearTimeout(searchTimer);
          clearHighlights();
        };
      }, 'conversation-search: listeners');
    }
      return { apply };
    })());

