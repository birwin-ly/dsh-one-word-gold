    // ===== 页面控制：Ctrl+Tab 切换会话、PageUp/PageDown 翻页 =====
    part('pageControl', (() => {
      function visibleRows() {
        const nodes = [...document.querySelectorAll(DOM.sessionRow)];
        return nodes.filter((node) => node.getClientRects().length > 0);
      }

      function isCurrentRow(node) {
        if (node.getAttribute('aria-current') === 'page' || node.getAttribute('aria-selected') === 'true') return true;
        return /(^|[\s_-])(active|selected|current)([\s_-]|$)/i.test(String(node.className || ''));
      }

      function stepSession(direction) {
        const rows = visibleRows();
        if (rows.length < 2) return false;
        let index = rows.findIndex(isCurrentRow);
        if (index < 0) index = 0;
        const next = rows[(index + direction + rows.length) % rows.length];
        if (!next) return false;
        const clickable = next.querySelector('button, [role="button"], a') || next;
        clickable.click();
        return true;
      }

      function inEditable(target) {
        if (!target || typeof target.closest !== 'function') return false;
        return Boolean(target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]'));
      }

      function apply(ctx) {
        ctx.effect(() => {
          const onKeyDown = (event) => {
            if (!flagOn('pageControl')) return;
            if (event.defaultPrevented || event.isComposing) return;

            // Ctrl+Tab / Ctrl+Shift+Tab：当前工作区里的下一个 / 上一个会话。
            if (event.key === 'Tab' && event.ctrlKey && !event.altKey && !event.metaKey) {
              if (stepSession(event.shiftKey ? -1 : 1)) {
                event.preventDefault();
                event.stopPropagation();
              }
              return;
            }

            // PageUp / PageDown：翻页（输入框里保持原生行为）。
            if ((event.key === 'PageDown' || event.key === 'PageUp') && !event.ctrlKey && !event.metaKey && !event.altKey) {
              if (inEditable(event.target)) return;
              const scroller = transcriptScroller();
              if (!scroller) return;
              const page = Math.max(120, Math.round(scroller.clientHeight * 0.85));
              const delta = event.key === 'PageDown' ? page : -page;
              event.preventDefault();
              try {
                scroller.scrollBy({ top: delta, behavior: 'smooth' });
              } catch {
                scroller.scrollTop += delta;
              }
            }
          };
          window.addEventListener('keydown', onKeyDown, { capture: true });
          return () => { window.removeEventListener('keydown', onKeyDown, { capture: true }); };
        }, 'page-control: shortcuts');
      }

      return { apply };
    })());

