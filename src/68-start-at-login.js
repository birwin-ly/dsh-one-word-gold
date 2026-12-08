    // ===== start at login (Settings -> General, second row) =====
    parts.push((() => {
      const React = require('react');
      const h = React.createElement;
      const NS = 'one-word-gold';
      function Switch({ checked, busy, onToggle, label }) {
        const width = 36;
        const height = 20;
        const knob = 16;
        return h('button', {
          type: 'button',
          role: 'switch',
          'aria-checked': checked ? 'true' : 'false',
          'aria-label': label,
          disabled: busy,
          onClick: onToggle,
          style: {
            flex: 'none',
            position: 'relative',
            width,
            height,
            padding: 0,
            border: 'none',
            borderRadius: height / 2,
            cursor: busy ? 'default' : 'pointer',
            opacity: busy ? 0.6 : 1,
            background: checked ? 'var(--dsw-alias-brand-primary, #4d6bfe)' : 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.28))',
            transition: 'background .16s ease',
          },
        }, h('span', {
          style: {
            position: 'absolute',
            top: (height - knob) / 2,
            left: checked ? width - knob - 2 : 2,
            width: knob,
            height: knob,
            borderRadius: '50%',
            background: '#fff',
            boxShadow: '0 1px 2px rgba(0,0,0,.25)',
            transition: 'left .16s ease',
          },
        }));
      }

      function AutostartRow() {
        const [state, setState] = React.useState({ loading: true, enabled: false, busy: false, supported: true, error: '' });
        React.useEffect(() => {
          let alive = true;
          fetch('/one-word-gold/autostart', { headers: { accept: 'application/json' }, cache: 'no-store' })
            .then((response) => (response.ok ? response.json() : null))
            .then((body) => {
              if (!alive) return;
              setState({
                loading: false,
                busy: false,
                enabled: !!(body && body.enabled),
                supported: !(body && body.supported === false),
                error: body && body.ok === false ? String(body.error || '') : '',
              });
            })
            .catch((failure) => {
              if (!alive) return;
              setState({ loading: false, busy: false, enabled: false, supported: true, error: String(failure && failure.message ? failure.message : failure) });
            });
          return () => { alive = false; };
        }, []);

        async function toggle() {
          if (state.busy) return;
          const next = !state.enabled;
          setState((previous) => ({ ...previous, busy: true, enabled: next, error: '' }));
          try {
            const response = await fetch('/one-word-gold/autostart', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ enabled: next }),
            });
            const body = await response.json().catch(() => ({}));
            if (!response.ok || !body.ok) throw new Error(body.error || String(response.status));
            setState({ loading: false, busy: false, enabled: !!body.enabled, supported: true, error: '' });
          } catch (failure) {
            const reason = failure && failure.message ? failure.message : String(failure);
            setState((previous) => ({ ...previous, busy: false, enabled: !next, error: `${t('autostart.failed')}${reason}` }));
          }
        }

        const status = state.loading ? '' : (state.enabled ? t('autostart.on') : t('autostart.off'));
        return h('div', {
          'data-owg-autostart': '',
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: '16px 0',
            fontSize: 14,
            lineHeight: '22px',
            color: 'var(--dsw-alias-label-primary, inherit)',
            borderBottom: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.16))',
          },
        },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('span', null, t('autostart.label')),
            status ? h('span', {
              style: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #9aa0a6)' },
            }, status) : null),
          h('div', { style: { fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, #b6b6b6)' } },
            state.supported ? t('autostart.hint') : t('autostart.unsupported')),
          state.error ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-danger, #e5534b)' } }, state.error) : null),
        h(Switch, {
          checked: state.enabled,
          busy: state.loading || state.busy || !state.supported,
          label: t('autostart.label'),
          onToggle: toggle,
        }));
      }

      function apply(ctx) {
        ctx.slots.inject('settings.general.item', () => ctx.slots.register({
          name: 'settings.general.item',
          id: 'one-word-gold-autostart',
          // General rows sort by order: language 0, appearance 10, font-size 11,
          // transcript-view 12, developer-tools 15, shortcuts 16, link-opening 17,
          // composer-enter 20, performance-usage 30, update rows 95/100. Order 1
          // therefore sits directly under the first row, as requested.
          order: 1,
          locale: NS,
        }, AutostartRow));
      }

      return { apply };
    })());

