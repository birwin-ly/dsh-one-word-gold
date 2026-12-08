    // ===== transcript export =====
    part('exportTxt', (() => {
      // The Host route reads the durable session log and answers plain text with
      // an RFC 5987 filename, so the browser never parses session records.
      async function save(sessionId) {
        const response = await fetch(`/one-word-gold/session-txt?session=${encodeURIComponent(sessionId)}`);
        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          throw new Error(`${response.status} ${detail.slice(0, 200)}`.trim());
        }
        const blob = await response.blob();
        const disposition = response.headers.get('content-disposition') || '';
        const matched = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
        const filename = matched ? decodeURIComponent(matched[1]) : `session-${sessionId.slice(8, 16)}.txt`;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.rel = 'noopener';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
        return filename;
      }

      function notify(scope, text, success) {
        try {
          if (scope.contextMenus && typeof scope.contextMenus.notify === 'function') {
            scope.contextMenus.notify(text, success);
            return;
          }
        } catch { /* fall through to the console */ }
        console.log('[one-word-gold]', text);
      }

      const React = require('react');

      // A small document glyph: a page with a folded corner and text lines.
      function DocumentIcon() {
        return React.createElement('svg', {
          width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.2,
          strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        },
          React.createElement('path', { d: 'M4.3 1.9h4.9l2.5 2.5v9.7H4.3z' }),
          React.createElement('path', { d: 'M9.2 1.9v2.6h2.5' }),
          React.createElement('path', { d: 'M6.1 7.7h3.8' }),
          React.createElement('path', { d: 'M6.1 9.7h3.8' }),
          React.createElement('path', { d: 'M6.1 11.7h2.4' }),
        );
      }

      function apply(ctx) {
        // The menu supports an icon slot keyed by `action.icon.key`; register the
        // renderer once for this plugin's key.
        try {
          ctx.slots.inject('contextMenu.icon', function* () {
            yield ctx.slots.register(
              { name: 'contextMenu.icon', key: 'one-word-gold.export-txt' },
              DocumentIcon,
            );
          });
        } catch (error) {
          console.warn('[one-word-gold] icon slot registration failed', error && error.message);
        }

        ctx.inject(['contextMenus'], (scope) => {
          scope.effect(() => scope.contextMenus.register({
            id: 'one-word-gold.export-txt',
            // The Session header's "more actions" menu; the host owns the trigger.
            target: 'sessionHeader',
            order: 110,
            resolve: ({ sessionId }) => [{
              id: 'export-txt',
              label: t('export.label'),
              icon: { key: 'one-word-gold.export-txt' },
              run: async () => {
                try {
                  const filename = await save(sessionId);
                  notify(scope, `${t('export.saved')}: ${filename}`, true);
                } catch (error) {
                  const reason = error && error.message ? error.message : String(error);
                  notify(scope, `${t('export.failed')}${reason}`, false);
                }
              },
            }],
          }), 'one-word-gold: transcript menu');
        });
      }

      return { apply };
    })());

