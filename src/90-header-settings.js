    // ===== 顶部标签栏：设置按钮 =====
    // 与「更多操作」并排，点击打开 DSH 设置面板（走和快捷键同一条路径）。
    parts.push((() => {
      const React = require('react');
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
      const { Button, Tooltip, IconSettingsOutlineRegular } = primitives;
      const h = React.createElement;

      function SettingsButton() {
        return h(Tooltip, { label: '设置', side: 'bottom', align: 'end', portal: true },
          h(Button, {
            size: 'sm',
            icon: h(IconSettingsOutlineRegular, { size: 15 }),
            'aria-label': '设置',
            'data-owg-settings-button': '',
            style: { color: 'var(--dsw-alias-label-secondary)', width: 28, padding: 0, flex: 'none' },
            onPointerDown: (event) => { event.stopPropagation(); },
            onClick: (event) => { event.stopPropagation(); openSettingsPanel(); },
          }));
      }

      function apply(ctx) {
        try {
          ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
            name: 'conversation.session.header.utilities',
            id: 'one-word-gold-settings',
            order: 110,
          }, SettingsButton));
        } catch (error) {
          console.warn('[one-word-gold] settings button failed', error && error.message);
        }
      }

      return { apply };
    })());

    return {
      inject: ['slots'],
      apply(ctx) {
        const mounted = new Map();

        // 0.3.4 removed the composer cost chip; drop one left behind by an
        // older instance on hot reload, so the removal is visible immediately.
        try {
          for (const stale of document.querySelectorAll('[data-owg-turn-cost]')) stale.remove();
        } catch { /* ignore */ }

        const report = (where, error) => {
          // One broken section must not take the whole plugin, or the app,
          // down: log it and keep the remaining sections alive.
          console.warn(`[one-word-gold] ${where} failed:`, error);
          try {
            const message = error instanceof Error ? (error.stack || error.message) : String(error);
            fetch('/one-word-gold/client-error?where=' + encodeURIComponent(where) + '&message=' + encodeURIComponent(message)).catch(() => {});
          } catch { /* ignore */ }
        };

        // 开关控制的部分：每个模块跑在自己的 fiber 里，关掉就整块卸载。
        // 同一个键可以带多个模块（如「删除会话」同时管回收站和右键删除）。
        const mount = (key) => {
          if (mounted.has(key)) return;
          const modules = parts.filter((entry) => entry.key === key);
          if (!modules.length) return;
          const fibers = [];
          for (const module of modules) {
            try {
              if (typeof ctx.plugin === 'function') {
                fibers.push(ctx.plugin(module));
              } else {
                // 兜底：宿主没有子 fiber 能力时直接挂载，开关仍能记住，重启后生效。
                module.apply(ctx);
                fibers.push({ dispose: () => {} });
              }
            } catch (error) {
              report(`mount ${key}`, error);
            }
          }
          mounted.set(key, fibers);
        };

        const unmount = (key) => {
          const fibers = mounted.get(key);
          if (!fibers) return;
          mounted.delete(key);
          for (const fiber of fibers) {
            try {
              fiber.dispose();
            } catch (error) {
              report(`unmount ${key}`, error);
            }
          }
        };

        // 不受开关控制的常驻部分。
        for (const module of parts) {
          if (module.key) continue;
          try {
            module.apply(ctx);
          } catch (error) {
            report('section-apply', error);
          }
        }

        const sync = () => {
          for (const module of parts) {
            if (!module.key) continue;
            if (flagOn(module.key)) mount(module.key);
            else unmount(module.key);
          }
        };

        sync();
        const offFlags = onFlags(sync);
        // DOM 契约自检：等界面渲染出来再比一次，缺项会写进 client-error.log，
        // 这样 DSH 升级改了类名时是「有记录」而不是「功能悄悄没了」。
        const contractTimer = window.setTimeout(() => {
          try { checkDomContract(); } catch { /* diagnostics must never throw */ }
        }, 4000);
        ctx.effect(() => () => {
          window.clearTimeout(contractTimer);
          offFlags();
          for (const key of [...mounted.keys()]) unmount(key);
        }, 'one-word-gold: flag supervisor');
      },
    };
  },
});
