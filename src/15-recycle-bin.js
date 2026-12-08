    // ===== recycle bin =====
    part('deleteSession', (() => {
      const React = require('react');
      const h = React.createElement;
      // A trash can: lid, body and two ribs, matching the settings glyph weight.
      function TrashIcon() {
        return h('svg', {
          width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.3,
          strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        },
          h('path', { d: 'M2.5 4.5h11' }),
          h('path', { d: 'M6 4.5V3.2h4v1.3' }),
          h('path', { d: 'M3.6 4.5l.7 8.3h7.4l.7-8.3' }),
          h('path', { d: 'M6.4 7v3.4M9.6 7v3.4' }));
      }

      function apply(ctx) {
        // The bin now lives in the Session header's "more actions" menu: one
        // trash-can entry that opens the folder holding the deleted sessions.
        // The footer button is gone so the action has a single home.
        try {
          ctx.slots.inject('contextMenu.icon', function* () {
            yield ctx.slots.register({ name: 'contextMenu.icon', key: 'one-word-gold.trash' }, TrashIcon);
          });
        } catch (error) {
          console.warn('[one-word-gold] trash icon slot failed', error && error.message);
        }
        ctx.inject(['contextMenus'], (scope) => {
          scope.effect(() => scope.contextMenus.register({
            id: 'one-word-gold.trash',
            // ui-conversation augments ContextMenuTargetMap with `sessionHeader`
            // for the header's More button, and that menu is deliberately kept
            // apart from the row/title `session` menu, so this is the target the
            // trash entry belongs to.
            target: 'sessionHeader',
            order: 100,
            resolve: () => [{
              separatorBefore: true,
              id: 'trash',
              label: t('trash.title'),
              icon: { key: 'one-word-gold.trash' },
              run: async () => {
                const say = (text, success) => {
                  try {
                    if (typeof scope.contextMenus.notify === 'function') { scope.contextMenus.notify(text, success); return; }
                  } catch { /* fall through */ }
                  console.log('[one-word-gold]', text);
                };
                try {
                  const response = await fetch('/one-word-gold/trash-open', { method: 'POST' });
                  const body = await response.json().catch(() => ({}));
                  if (!response.ok || !body.ok) throw new Error(body.error || String(response.status));
                  say(t('trash.opened'), true);
                } catch (error) {
                  const reason = error && error.message ? error.message : String(error);
                  say(`${t('trash.failed')}${reason}`, false);
                }
              },
            }],
          }), 'one-word-gold: trash menu');
        });
      }
      return { apply };
    })());

