    // ===== 聊天框：Enter 发送 / Alt+Enter 换行 =====
    parts.push((() => {
      const EDITABLE = 'input, textarea, [contenteditable="true"], [contenteditable=""]';

      function editableOf(node) {
        const el = node && node.nodeType === 1 ? node : (node && node.parentElement ? node.parentElement : null);
        if (!el || typeof el.closest !== 'function') return null;
        return el.closest(EDITABLE);
      }

      function isEnter(event) {
        return event.key === 'Enter' || event.code === 'Enter' || event.keyCode === 13;
      }

      /**
       * Present the Alt+Enter as a Shift+Enter so DSH's keymap takes its
       * `event.shiftKey === true` branch: no submit, the browser inserts the
       * line break natively. Alt has to be cleared as well, because the keymap
       * checks `altKey` first and would swallow the event outright. The event
       * object is shared by every listener, so rewriting it once covers Lexical
       * and DSH's own gesture layer.
       */
      function asShiftEnter(event) {
        try {
          Object.defineProperty(event, 'shiftKey', { configurable: true, get: () => true });
          Object.defineProperty(event, 'altKey', { configurable: true, get: () => false });
        } catch { /* keep DSH's default handling when the event is frozen */ }
      }

      function onKeyDown(event) {
        if (!isEnter(event)) return;
        // Shift+Enter already breaks the line, Ctrl/Cmd+Enter submits: both keep
        // working untouched. Only the plain Alt+Enter combination is rewritten.
        if (!event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) return;
        if (event.isComposing) return;
        if (!editableOf(event.target)) return;
        asShiftEnter(event);
      }

      function apply(ctx) {
        ctx.effect(() => {
          window.addEventListener('keydown', onKeyDown, true);
          return () => {
            window.removeEventListener('keydown', onKeyDown, true);
          };
        }, 'one-word-gold: composer enter keys');
      }

      return { apply };
    })());

