    // ===== 隐藏顶栏编辑选项（只收标题栏「编辑」菜单）=====
    part('hideTopEdit', (() => {
      const HIDDEN_ATTR = 'data-owg-hidden-top-edit';
      // 标题栏菜单里的「编辑」：各语言文案都认。
      const EDIT_LABEL = /^(编辑|編集|编辑菜单|edit|editar|modifier|bearbeiten|изменить|편집|수정)$/i;

      // 标题栏「应用 / 编辑」菜单由 preload 建在 open shadow root 里：
      // div[data-windows-menu] -> shadowRoot -> div[role=menubar] > button[role=menuitem]。
      // document.querySelectorAll 穿不过 shadow root，所以隐藏过的节点必须自己记着，
      // 否则关掉开关时找不到它，「编辑」就再也回不来。
      function captionMenus() {
        const found = [];
        for (const host of document.querySelectorAll('[data-windows-menu]')) {
          const root = host.shadowRoot;
          if (!root) continue;
          for (const node of root.querySelectorAll('button[role="menuitem"]')) found.push(node);
        }
        return found;
      }

      function captionEditButtons() {
        return captionMenus().filter((node) => EDIT_LABEL.test((node.textContent || '').trim()));
      }

      const hidden = new Set();

      function sweep() {
        let hits = 0;
        for (const node of captionEditButtons()) {
          if (node.hasAttribute(HIDDEN_ATTR)) continue;
          node.setAttribute(HIDDEN_ATTR, '');
          node.style.setProperty('display', 'none', 'important');
          hidden.add(node);
          hits += 1;
        }
        return hits;
      }

      function restore() {
        for (const node of hidden) {
          try {
            node.removeAttribute(HIDDEN_ATTR);
            node.style.removeProperty('display');
          } catch { /* the menu host may already be gone */ }
        }
        hidden.clear();
      }

      function apply(ctx) {
        ctx.effect(() => {
          let observer = null;
          let timer = 0;
          const schedule = () => {
            if (timer) return;
            timer = window.setTimeout(() => {
              timer = 0;
              if (flagOn('hideTopEdit')) sweep();
            }, 300);
          };
          const sync = () => {
            if (!flagOn('hideTopEdit')) {
              restore();
              return;
            }
            sweep();
          };
          if (typeof MutationObserver === 'function') {
            observer = new MutationObserver(schedule);
            observer.observe(document.body, { childList: true, subtree: true });
          }
          const off = onFlags(sync);
          sync();
          // The menu host is appended once the shell overlay exists, which can be
          // later than this part runs; a short bounded burst covers that without
          // keeping a timer alive for the whole session.
          const retries = [300, 900, 1800, 3000].map((delay) => window.setTimeout(() => {
            if (flagOn('hideTopEdit')) sweep();
          }, delay));
          return () => {
            off();
            if (timer) window.clearTimeout(timer);
            for (const handle of retries) window.clearTimeout(handle);
            if (observer) observer.disconnect();
            restore();
          };
        }, 'hide-top-edit: caption menu only');
      }

      return { apply };
    })());

