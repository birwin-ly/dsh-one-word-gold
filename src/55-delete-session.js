    // ===== 删除会话 =====
    part('deleteSession', (() => {
      function notify(scope, text, success) {
        try {
          if (scope.contextMenus && typeof scope.contextMenus.notify === 'function') {
            scope.contextMenus.notify(text, success);
            return;
          }
        } catch { /* fall through to the console */ }
        console.log('[one-word-gold]', text);
      }

      async function remove(sessionId, scope, ctx) {
        const ok = window.confirm(`${t('delete.confirm')}\n\n${sessionId}\n\n${t('delete.hint')}`);
        if (!ok) return;
        // Export first: deleting moves the session folder out of the store.
        let savedPath = '';
        try {
          const exported = await fetch(
            `/one-word-gold/session-txt?session=${encodeURIComponent(sessionId)}&save=1`,
            { headers: { 'accept-language': navigator.language || '' } },
          );
          const data = await exported.json().catch(() => ({}));
          if (data && data.ok && data.path) savedPath = data.path;
        } catch { /* the export is best effort; the delete still proceeds */ }
        const response = await fetch('/one-word-gold/session-delete', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) {
          notify(scope, `${t('delete.failed')}${result.error || response.status}`, false);
          return;
        }
        const base = `${t('delete.done')} (${String(sessionId).slice(8, 16)}…)`;
        notify(scope, savedPath ? `${base} · ${t('delete.saved')} ${savedPath}` : base, true);
        // Refresh the sidebar list in place; a full page reload is the last resort
        // for hosts that do not expose the Session client service.
        if (!refreshSidebar(ctx, sessionId)) window.setTimeout(() => window.location.reload(), 900);
      }

      /**
       * Drop the deleted Session from the client list and pull the Host baseline
       * again, so the sidebar loses the row without reloading the whole app.
       * @returns true when the Session service handled the removal.
       */
      function refreshSidebar(ctx, sessionId) {
        let sessions;
        try { sessions = ctx && typeof ctx.get === 'function' ? ctx.get('sessions') : undefined; } catch { sessions = undefined; }
        if (!sessions) return false;
        // Remember the title before the row disappears: the DOM check below uses
        // it to catch a sidebar that kept the row after the store dropped it.
        let title = '';
        try {
          const list = sessions.list && typeof sessions.list.getSnapshot === 'function'
            ? sessions.list.getSnapshot()
            : null;
          const summary = list && list.byId ? list.byId[sessionId] : undefined;
          title = String((summary && (summary.displayTitle || summary.title)) || '');
        } catch { /* ignore */ }
        // Drop the row locally first, then pull the Host baseline. The Host may
        // still list the folder it just moved, so drop it again after the pull;
        // otherwise the sidebar row comes straight back and looks unrefreshed.
        const drop = () => {
          try {
            if (typeof sessions.handleSessionRemoved === 'function') sessions.handleSessionRemoved(sessionId);
          } catch (error) {
            console.warn('[one-word-gold] session removal not applied', error);
          }
        };
        const rowStuck = () => {
          try {
            const list = sessions.list && typeof sessions.list.getSnapshot === 'function'
              ? sessions.list.getSnapshot()
              : null;
            if (list && list.byId && list.byId[sessionId]) return true;
          } catch { /* fall through to the DOM check */ }
          if (!title) return false;
          try {
            return [...document.querySelectorAll(DOM.sessionRow)]
              .some((row) => String(row.textContent || '').includes(title));
          } catch {
            return false;
          }
        };
        const reloadIfStuck = () => {
          // Last resort: the sidebar still shows the deleted row (the list or
          // its derived view did not apply the removal). Reload once so the
          // sidebar is guaranteed to be rebuilt from the Host.
          window.setTimeout(() => { if (rowStuck()) window.location.reload(); }, 600);
        };
        drop();
        try {
          if (typeof sessions.refresh === 'function') {
            void Promise.resolve(sessions.refresh()).then(drop).then(reloadIfStuck).catch((error) => {
              console.warn('[one-word-gold] session list refresh failed', error);
              reloadIfStuck();
            });
          }
        } catch (error) {
          console.warn('[one-word-gold] session list refresh failed', error);
        }
        return true;
      }

      function action(sessionId, scope, ctx, extra) {
        return {
          id: 'delete-session',
          label: t('delete.label'),
          run: async () => {
            try {
              await remove(sessionId, scope, ctx);
            } catch (error) {
              const reason = error && error.message ? error.message : String(error);
              notify(scope, `${t('delete.failed')}${reason}`, false);
            }
          },
          ...extra,
        };
      }

      function apply(ctx) {
        ctx.inject(['contextMenus'], (scope) => {
          // Row menu only: the 更多操作 menu no longer carries a delete entry.
          scope.effect(() => scope.contextMenus.register({
            id: 'one-word-gold.delete-session',
            target: 'session',
            order: 900,
            resolve: ({ sessionId }) => [action(sessionId, scope, ctx)],
          }), 'one-word-gold: delete session (row)');
        });
      }

      return { apply };
    })());

