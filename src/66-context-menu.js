    // ===== 更多操作：隐藏内置「反馈」行 =====
    // The context menu has no unregister API and its rows carry no per-entry id,
    // so the built-in feedback row is matched by its localized label and hidden
    // in the DOM as soon as the menu appears.
    parts.push((() => {
      const MENU_ATTR = 'data-context-menu';
      const MARK = 'data-owg-hidden';
      // Every `menu.feedback` label the built-in export plugin ships (zh, en, ja,
      // es, fr, de, ru, pt); an unknown locale falls back to the prefix test.
      const FEEDBACK = new Set([
        '反馈', 'Feedback', 'フィードバック', 'Comentarios', 'Commentaires',
        'Rückmeldung', 'Обратная связь', 'Comentários',
      ]);

      function isFeedbackLabel(label) {
        if (!label) return false;
        if (FEEDBACK.has(label)) return true;
        return /^反馈/.test(label) || /^feedback$/i.test(label);
      }

      function hideRow(row) {
        const wrap = row.parentElement;
        const peers = wrap && typeof wrap.querySelectorAll === 'function'
          ? wrap.querySelectorAll('[role="menuitem"]')
          : null;
        // Hide the wrapper only when it wraps this single row (that also removes
        // its separator); otherwise hide the row alone.
        const target = peers && peers.length > 1 ? row : (wrap || row);
        if (!target || target.getAttribute(MARK) === '1') return false;
        target.setAttribute(MARK, '1');
        target.style.display = 'none';
        const previous = target.previousElementSibling;
        if (previous && previous.getAttribute('role') === 'separator') previous.style.display = 'none';
        return true;
      }

      function sweep(menu) {
        if (!menu || typeof menu.querySelectorAll !== 'function') return false;
        let changed = false;
        for (const row of menu.querySelectorAll('[role="menuitem"]')) {
          const label = (row.textContent || '').replace(/\s+/g, ' ').trim();
          if (isFeedbackLabel(label) && hideRow(row)) changed = true;
        }
        return changed;
      }

      function apply(ctx) {
        ctx.effect(() => {
          // The menu is created in one React commit. A MutationObserver callback
          // runs as a microtask *before* the frame paints, so hiding the row here
          // means it is never visible — the old 200 ms gate let it flash first.
          const menuOf = (node) => {
            if (!node || node.nodeType !== 1) return null;
            if (typeof node.matches === 'function' && node.matches(`[${MENU_ATTR}]`)) return node;
            if (typeof node.closest === 'function') {
              const outer = node.closest(`[${MENU_ATTR}]`);
              if (outer) return outer;
            }
            if (typeof node.querySelector === 'function') return node.querySelector(`[${MENU_ATTR}]`);
            return null;
          };
          // 菜单是挂在 body 下的 portal，React 可能分两次提交（先容器、后内容），
          // 所以这里必须保留 subtree；改成只看直接子节点会让「反馈」行闪一下。
          const observer = typeof MutationObserver === 'function'
            ? new MutationObserver((records) => {
              for (const record of records) {
                if (record.addedNodes.length === 0) continue;
                for (const node of record.addedNodes) {
                  const menu = menuOf(node);
                  if (menu) sweep(menu);
                }
              }
            })
            : null;
          if (observer) observer.observe(document.body, { childList: true, subtree: true });
          // A menu that is already open when this part mounts.
          for (const menu of document.querySelectorAll(`[${MENU_ATTR}]`)) sweep(menu);
          return () => {
            if (observer) observer.disconnect();
          };
        }, 'one-word-gold: hide feedback row');
      }

      return { apply };
    })());

