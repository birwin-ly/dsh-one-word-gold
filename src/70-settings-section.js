    // ===== 设置页：一言千金（齿轮图标 + 纵列开关）=====
    parts.push((() => {
      const React = require('react');
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
      const Switch = primitives.Switch;
      const NS = 'one-word-gold';

      // 设置导航图标：桌面的 OneWorldGold.ico（转成 64px PNG 内联，避免额外的
      // 资源路由；客户端的包资源路由只认 svg/png/webp/jpg）。
      const SETTINGS_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAR/0lEQVR4nO1aCXCd1XU+5977///bJS8SxAa8sJTFrBK2A2ksd5JpM2VNeIoxgQAFjEsoS0IICUQWDGWAZCiYwcFAy2LSQYKkKSTNtEkkk5ZgW17AC8bGBi/Y4EV6etL/3r/dezvn/u/JwvEmG9q0ozN+fk//Xc9yz/nOuT/AMA3TMA3TMA3TMA3TMA3TnzzpjmlCa0D4/0BatzDDUMc00dYGXOs8b2lpYfB/nbQGNJ+WFmaYrPxt2oB+5/lQtEhj6HvdukedLV1X3Lrp97NHVNeBPzlttsB+Nbj3hretvOWUj9++8uZdK7/+o61LL/9Zz+pvvPjem99sMH0HWUJHxzRB31uWzLhM77pcb14046+0BrPeoe6PLIv2uK82caiT7JspmrQVEFsVANAHVq16PJOD5XY2PSkHGKFb+qDYvTurEB/sefLJJdbF58/LM9V7vZIbz0+nuKWkglyaQ6GI7wqR00ZQc/as0dRUr+kbIbxIlZREZl2DCL/WeqEm4UyfvjA68B4BaX+trftux8NnPs8R2yX93rxs9rkO670k0t75KoSTEKMEYyxBa2sdeVoL+rkWtcxlM3CaUhL6XRrK/ESSM9+3Fh/z6stfhFZU8YbJ8vcwAKBx69KLlyRsdY7WHKSuuf/3655raW5GSVaHrbHwB/Wvio8jLozefeO2sUnbHXlc4/yVe8+Ph8G7OdOIoD7ouvqclFO+R8nyJZkkQhhp8H1FmwBZWYIx2o8Gx2ZA6i15MgI0yzLQKEeNSFi7uvHbx01ufwRW5y2c1B4MZoY22/HzW2rHj9mwIWGrkVGkZU3G4eXAWe6FmQfGNT7TTkeGjGbOnDVYVUqVNnTdWVPrbFzsB7JnTMPPpra15Xlz854+YiicV86xYf7DpTPvtMTuexNC20VPqp6ASQBGKmTUgWRLXyFJggTiaaW1QgDGK3NROwahBGRismG0Y4fSWiMiDmiIqLY2XpQG0fS9fWGUcOTZo2tU2weLr2zBya330ZRk5uvefDQ3ZuLHac/P8f6P151p4br7anP8pI93yg6aK7+6/RNz41A039ExjdOZ++DNrz1xdJ2avaunrJQSZH6Gqb2n1RBLjJgdaCGukRiJ+yBqlXBs7keZO4455/kfxcJpYXRuq46zvV2zqRMuWpq01ZnlQJOgGWiQQmjg3OGhP36cSDiBLTa3yKh8SRhFaa0ZSziYkVEIti2U69q/Gntu24V7WwA7ZO235Rkxv3nJzPuPqtOzd3V7gVKG708wHzNYjV/xYYstwvyIxWIEQv9pUAqYHwQyly49vG3ZzAWrOh7PEPO00fis5hmddVB8rbC4Bo2KnmoNPAwBOSpUsOXHUbD6jUzSnS2l/znQkhxwpuSF0g/B54wzqa3XadV83Y5PKJ0dIvMcm9vlpqVXXVSTKX2/u+CFWnNRYbWizfijlGHKaL8axI0lVJHAPixFKmCFXi/MZf0rRte+/pt1y26uIy2REKo9I+D/xhkdMRg4HwjISuVIpRNeXvBo4kc7gjCMUEUKlZSggE4joNXvail47jUzqKlJDUkAWgPOWX2q3rroe6NsVpznB4GmYGRAzZ5en7CAKuzR5JwrTVUYEP9JoqsegepzFN09QZBMRFNq2Y7frl/8g2Orpkp7yOkxPy/0qa2OgxxAK+MmKq7G9ZQMI2acySDghVprmU1bzA/4a2Ma5r1TPVpDEgBAnrW2tiqF792RS+sxng+RRmQD7A98xSYd76mK3yrNpskchvhY6PgzMC4eStuxeothaNnB6Vn7vX9f8x/fG2W8+tIbxOipc4uA6ZuTCQsZg9gQKgFPa2RKEy/VRc0xU4IDdz3wBKv/7v6QIx5M+3QO31txY30y+nAt41FNGJL/MS550DmvaLMijT8KstW4OSCCipMwTYMMuuorQEW1GWH1lawl23smfrnhS4m+pUu388bG+eGGP+Rb60ZGPyz2B2DMPPY6A/PQMkqBsixmJWwbdhb5VSef/9IL1WO8N4/sgMrvnGbOoAh3N+eyMCIMq+GdPDFIRJQayRwHKbrKc8VTVViLv+lv0s6AxQzWQPWpEacoumFQk5PnHlW7aQHivaphY4/SXQ3W8Z9vb+kusBssGwtCgLElQJIDwSUAy2J8RK1jMWTd3b18hmFe75v5gwvAOAzavndZGCmNDMG2kGXSXGTTXKRSTFiCogB5m1goRqdVSdCOiOGKqVbxQVVSew4NEZktgahYCEqj1VMIwpqsf8HWrsueIgawcWm4alXeHj/llad8j72TsMkfgCJ4ITgiRw5KsfVuiT20ZUftWSd+4aWXjOb3AkeDSRwogSCHsWnpTWOE3tRY8iLgaFlhKLb7gV4ZKe1zhmkA6wSG8uhsWtjErFuOKBKElfBoPMWAuzAhcpD5Vw5F3MHIjZCS6QeaxqMgn1Cbw+u2LZ+Z6bYuuX7SpOb+Te/cMYaV3z3T8yUAMkglOfg+X4wiOysojF87YXqrR/ObULofzR9UAHNOW4Mmf9CFSbaNaaWYDiOxUiemTBt/xl091X4fdj2ZUmzZWNcrTGUQXoDI/7Imx2r6XDqjmhKVOJQNePuK6gf7Co0ElZnjCEZhlFr6+yMJCAwQRXcxiGqzagb328/Yuvjau8D/aHQ6Cak+lywOweIMy5IXj2t8bkUMGPN8zpxTdXNz6wGZPzAUrgAGHZXPEikNSgr0PLltXONdPbrrBqt9Y4/K59s14qwSAKyvfF7YunL2sUW3+xqO+pZMDkYW+wJpfCDZOmlak7Me5BNAayEYKsk39fWLv9dMuByCyzJpuKTsRZKQMVlDoS+MUgl5aiIhf+H5Muo3GJsR7CZBkQz7Kcx1dnYyxPYDZoiDSRysAxdhjvKZQBHSt7K6RTNogKi5MTbsOH1twc6mTta0s17j6fO2AMC9G7r+7lld3na34+jrKeUNQx0hIB+QA0kkFoTMpCyrpxdfGT/1lfmVrPrFzUvy33IsPTcIpdEyIONlT0kAD9DE+zgMgtJacAacwVoDnzumDamqJPbbUsnDOc9+TkERokjRAZ247cL5ibE4q1QNkXEEaNVQSUkpmYHOJo6Nj20GgBu2LLv8XxiWn02ndF1/SUUImvDsgBOkPRSKIWVAt360YsYMqfC3bjDyW8edO/fx9xd9LcplYJ5blhEo4xNMrFcayfsbLEHfhDxDKWi9IRM7WAdE4CaGay0F07X9asXRpmFOy76BBaLG6QsjEgRVbY49559/1Veq/2IQiVXZNBMatDRsVH2hSYYYMmAb3bL6Csj+S1PWziYy5wlTXvmJ6/JncxkhAEGS6VSyyDiVjDEI930Kf/wts4GdseKOXACdsQ+QsryNM7NYmEryhKNKp5j209YcEEQNCKJjmjj5/Plri4VR04OQv5VNC6FV7LworFLuG0WScpxa28G84CBR93vGnNvyXFpn3Oa6sD0Ot0CYwwigAqa0EMC8QHUXvLq1ZuF8u/p0BFAhKVk/OS6yWGFpYMz/vGnYK6vaH5EQqHR18vT5u4rhcV8t+7DTtoErrUy0IxWSq+Ncj65Nle5OJXmNlFmD57dNLDsTzm4tRJF4NJWg3CtOLiq+k4SnEjano7B80nmPdMdY/48yrsMUQFNsSkI4qyNprI+FVLyA8MvG5zZ1HjTEVGl6RQh/NvkfNpa9zCXIrUhw4rGK0BGkVKrQJ71QEsyXs4mRsY2vUYQB2z7mpf5SJLXU5Pz2gCittCCTUfyXZqHOziGX1dn+m041AvCjxNqSJ0MFyqbUUwh51tYV159oPOB+Kq37E0JXV4N14vkL3iiV7XtyWYtr4qCKCeIsznFLoUonw4u3L7983qbl1522/b1v10dq+zWWRQkYqmq2GafYKFxXBdzKvbqvVPeIBICVtLGbTdkYSf6+YzNKL8NshtsqKF5Fe6aYO5TFGhuXhmQJE6e0PVjo1Z2ZtKAoZMxrAChpZCSEpOPdyKIdb0c969YnHf+Hnq8o/DEDlKkujigzaQvCiC08ruGZ9/aV6h6RAIgIUTU2zgpB89eTDoUegFI5AIbR1dtXPJxuauo0IAeGQE1GS5SrHnVTFDGfMzNtFVNUCfvcKNIgGWM6VyoraQDUQAmAwj+5BEIoiXnxkAM75f0RO5ROqO2Xw4hyLi28QEe1OTbW81Zcb4qXlYzxUIm0RFYw/pwn15Q88Vg2Y3GqDlciWwyV4xyK4r6SVPHSFDgr4w06ZjKVYLynKN/esSL9GlWFD5TwHIEA2k1hUtZ/ZWG/yzbZFkFPALfsqaRV/v6HXbePntO5UA2+ydmbaDwxPPjer6lpoSSTVXzi/X39ervjmIyyYr4mwa14euPT4yLxoAILHQHbFshFuqVx1vwQ5hye9g8qALN85zQ+YcI1nkLxZDLBkZIVL9QqnYG6SG+Z20oIcM7+fQHNQQ6QqkrVe8E4VK3B4xsf7I1U8rsJR1CJzfzbUxT5ZC2hWjChCnsuY4ueAv762IYXfnGwdPfIj0ATaQvQZ6Of6utXPZagihQyqs2PzOkZ7y+aeSPdvnR13WANHlbV2eY3/mZk7/prr6QkiTZqgodxWO2SNj9+8ksLeov4m5osFbmpyDJQX63UBsBAXVPjUkrbAphbxj5l1d1ozkw+jlafmQCQhN6eZyc3zt8VSushKjJSsVGDZq7rR5mEP3dL13V/QeUqyhIHBrblzdya7W7MOYXn7Wj7W9uXz7y3q6slVfUDtHmTOySPnlUq64JtmUIm5QV7akUDnpEq/aiTjs3Knpg1seGJTbTG4Xj+T/AHh0Cxp2/B9etHWonC75Ynk+oUk5lpRNtCYMzqK7rZvz7hvOf+i2J9Q8PSqCo8U1BRm1YLoWrTKRtKZWtlb2nE1SeeN3+ZueFtqtdkDRsXzcyPzJXb+vqCUGkUFXxUraWasJdMCN7vWq3jp7a1ksWR0OEIiR1Kp9gK1uBJJ93iS1V7rVIozd0MXX2FdJsV1mRSxV9u7rrqUor1Vd9B5atxDU9s05h63nGE7ikGZWF5p2dTuzvfX/yNGQSTKecgy5k45afthV7x4xEjSKQq3FN0N25P2TbyIBDLArjwEXpqLE7vuTc4XMLDuRHe8If87LoR0ROFoh9SPR+BStDIbUtAIBOP9ia+dM8pp1zXVx23aeUPjrejleuiMERgPGIMraRjQ9lL3jm2YcFD1Of9jmmJCU2d/pau/NMja+W1u7r9iDK9PYkPpeZMcmZ9pFnimd3uCY9NOq+1+39UAERktqS5DW80P1w/KvxOT68f1/8ooUWtazI2L7qwUankAsbZfyql6M746oQVXOkHku5OGWXKQqDKpoQouvxpHyZ+hyKCWcC8DPHVx1NJeVOpFIWmakjBX8fB0LEA00kL3DJuDWSy9c2NF/9TPt88UJn+7AWgaQw5n3a5ecmMuzOp8n1uKdRKg6SKD0HbhMNFMiGoChQvghr63bByJTgQzui5zKWFcEvsA+DO036Q/J2VrV/31KoH+q494arbM4niA9STrtypIGOKplQCUwoch1l1dVnYvIV/fdyUF9sO5WWJT0UAVapeNGzuar7OtoK5gqmEWwpDZMz4FaTKNvku8wc5d6C8dVBxtCoMkI4Fgiq7/SUFfog7GQrLtlg5VGy+lH7OsvAiGYX1nGFWCAaerxRDtpsxvsjVmVtPbHh+YwVDDNkKEI6AqlJ/581vNtQ4fY8kHfnnXhBBEIB5CYIqZpTcDFyVVa7DDO8G7VEEMcFeUtkVQTujRjhY7FO7g9C+fdzUl5+nvqtWtdn1mTdGFbbsHIcYJhmr3cWSyS0Tzn60cCT7JzriN632vCrDYOuyK/6WoXubY8sTyMx9X0IYKbrtMDdKZBxGRab6b0ZToBNU1HAchH5XewjWi9vcUfc0Tpu/nQRM7wjtD+lRUjgAmA+T8HAH7uNlKbORrn99MnX0sR0XMJCXKiW/gEwek04Qdhx0QRrDQYgkgFtSHih8hwvrVV9mfzpx8j++a+YcdKlRfe+nvb2Z5emBQX/xeke6d4RPkQa/OEVEKXMYrjxNo2pA6K8HJpIUAWXo9krJQyeRXhmF2bfHTf6JOcNmDnonIN9+2F79f520qexQ0jM0kELmfqCs8rMi/KyF0d6eZ3V1O7Cp8qyT8qvBdcc5p2psPTI8P0zDNEzDNEzDNEzDNEwwdPpvUjzHrg1I4UcAAAAASUVORK5CYII=';

      function SettingsIcon({ size = 16 }) {
        // 1.3× the nav's requested edge; the nav's icon box centers it.
        const edge = Math.round(size * 1.3 * 10) / 10;
        return React.createElement('img', {
          src: SETTINGS_ICON,
          width: size,
          height: size,
          alt: '',
          'aria-hidden': 'true',
          style: {
            width: `${edge}px`,
            height: `${edge}px`,
            maxWidth: 'none',
            maxHeight: 'none',
            objectFit: 'contain',
            display: 'block',
          },
        });
      }

      const subscribeFlags = (listener) => onFlags(listener);
      const snapshotFlags = () => flags;
      const useFlags = () => React.useSyncExternalStore(subscribeFlags, snapshotFlags, snapshotFlags);

      const S = {
        wrap: { display: 'flex', flexDirection: 'column', gap: '2px', padding: '2px 2px 20px' },
        intro: {
          fontSize: '12px', lineHeight: '18px', padding: '0 4px 10px',
          color: 'var(--dsh-text-tertiary, #6b7280)',
        },
        row: (depth) => ({
          display: 'flex', alignItems: 'flex-start', gap: '12px',
          padding: '7px 10px', paddingLeft: `${10 + depth * 22}px`, borderRadius: '8px',
        }),
        main: { flex: '1 1 auto', minWidth: 0 },
        title: {
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          fontSize: '13px', lineHeight: '20px', cursor: 'pointer', userSelect: 'none',
          color: 'var(--dsh-text-primary, #111827)',
        },
        caret: (open) => ({
          display: 'inline-block', width: '9px', fontSize: '9px', flex: '0 0 auto',
          color: 'var(--dsh-text-tertiary, #9ca3af)',
          transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .15s ease',
        }),
        hint: {
          marginTop: '5px', padding: '7px 9px', borderRadius: '7px',
          background: 'rgba(15,17,21,.045)', fontSize: '12px', lineHeight: '18px',
          color: 'var(--dsh-text-secondary, #4b5563)',
        },
        divider: { height: '1px', margin: '4px 10px', background: 'rgba(15,17,21,.07)' },
        // 设置选项卡底部气泡：和上面的开关行拉开距离，圆角、浅底、轻阴影。
        notice: {
          marginTop: '18px', padding: '14px 16px 12px', borderRadius: '14px',
          background: 'rgb(240,238,234)', color: 'rgb(15,17,21)',
          border: '1px solid rgba(15,17,21,.10)',
          boxShadow: '0 10px 28px rgba(15,17,21,.10)',
          fontSize: '13px', lineHeight: '22px', letterSpacing: '.2px',
        },
        noticeTitle: {
          fontSize: '12px', fontWeight: 600, letterSpacing: '.1em',
          opacity: .55, marginBottom: '6px',
        },
        noticeLine: { margin: '0 0 4px' },
        noticeFooter: { display: 'flex', justifyContent: 'flex-end', marginTop: '8px' },
        noticeButton: {
          cursor: 'pointer', padding: '5px 14px', borderRadius: '8px',
          border: '1px solid rgba(15,17,21,.22)', background: 'transparent',
          color: 'rgb(15,17,21)', fontSize: '12px', lineHeight: '18px',
        },
      };

      const NOTICE_ACK = 'one-word-gold:notice-ack';

      // sessionStorage：DSH 每次启动确认一次；同一次启动内刷新页面不再弹。
      function noticeAcknowledged() {
        try { return sessionStorage.getItem(NOTICE_ACK) === '1'; } catch { return false; }
      }

      // 用户须知：设置选项卡内部的底部气泡，点「我已知晓」后消失。
      function Notice() {
        const [gone, setGone] = React.useState(noticeAcknowledged);
        if (gone) return null;
        return React.createElement('div', { style: S.notice, role: 'note', 'aria-label': t('notice.title') },
          React.createElement('div', { style: S.noticeTitle }, t('notice.title')),
          [t('notice.line1'), t('notice.line2')].map((line, index) => React.createElement('div', {
            key: index, style: S.noticeLine,
          }, line)),
          React.createElement('div', { style: S.noticeFooter },
            React.createElement('button', {
              type: 'button',
              style: S.noticeButton,
              onClick: () => {
                try { sessionStorage.setItem(NOTICE_ACK, '1'); } catch { /* ignore */ }
                setGone(true);
              },
            }, t('notice.ack'))));
      }

      function FlagRow({ node, depth }) {
        useFlags();
        const [open, setOpen] = React.useState(false);
        const parentKey = parentOfFlag(node.key);
        const parentOff = parentKey !== null && !flagOn(parentKey);
        const checked = flagOn(node.key);
        const label = t(node.titleKey);
        return React.createElement('div', { style: S.row(depth) },
          React.createElement('div', { style: S.main },
            React.createElement('span', {
              style: S.title,
              role: 'button',
              tabIndex: 0,
              title: t('row.expand'),
              onClick: () => setOpen((value) => !value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setOpen((value) => !value);
                }
              },
            },
              React.createElement('span', { style: S.caret(open) }, '▶'),
              label),
            open ? React.createElement('div', { style: S.hint }, t(node.hintKey)) : null),
          Switch
            ? React.createElement(Switch, {
              checked,
              disabled: parentOff,
              label,
              // Flip the *current* flag instead of trusting the value captured
              // when this row last rendered: a stale `checked` would otherwise
              // send the same value twice and leave the switch doing nothing.
              onChange: () => setFlag(node.key, !flagOn(node.key)),
            })
            : React.createElement('input', {
              type: 'checkbox',
              checked,
              disabled: parentOff,
              'aria-label': label,
              onChange: () => setFlag(node.key, !flagOn(node.key)),
            }));
      }

      // 整理工作区：设置里的按钮，点击即执行一次。
      // 把工作区根目录里不是成品的文件收进 归档/<类别>/；目录和隐藏文件不动。
      function OrganizeRow() {
        const [open, setOpen] = React.useState(false);
        const [busy, setBusy] = React.useState(false);
        const [status, setStatus] = React.useState('');
        const run = async () => {
          if (busy) return;
          setBusy(true);
          try {
            const api = window.__oneWordGold;
            const result = api && typeof api.organize === 'function'
              ? await api.organize()
              : { summary: t('organize.notReady') };
            setStatus(result && result.summary ? result.summary : t('organize.title'));
          } catch (error) {
            setStatus(`${t('organize.failed')}: ${error && error.message ? error.message : String(error)}`);
          } finally {
            setBusy(false);
          }
        };
        return React.createElement('div', { style: S.row(0) },
          React.createElement('div', { style: S.main },
            React.createElement('span', {
              style: S.title,
              role: 'button',
              tabIndex: 0,
              title: t('row.expand'),
              onClick: () => setOpen((value) => !value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setOpen((value) => !value);
                }
              },
            },
              React.createElement('span', { style: S.caret(open) }, '▶'),
              t('organize.title')),
            open ? React.createElement('div', { style: S.hint }, t('organize.hint')) : null,
            status ? React.createElement('div', { style: S.hint }, status) : null),
          React.createElement('button', {
            type: 'button',
            style: S.noticeButton,
            disabled: busy,
            onClick: run,
          }, busy ? t('organize.running') : t('organize.button')));
      }

      function Section() {
        useFlags();
        const rows = [];
        for (const node of FLAG_TREE) {
          rows.push(React.createElement(FlagRow, { key: node.key, node, depth: 0 }));
          for (const child of node.children || []) {
            rows.push(React.createElement(FlagRow, { key: child.key, node: child, depth: 1 }));
          }
          rows.push(React.createElement('div', { key: node.key + ':divider', style: S.divider }));
        }
        rows.push(React.createElement(OrganizeRow, { key: 'organize' }));
        rows.push(React.createElement('div', { key: 'organize:divider', style: S.divider }));
        rows.push(React.createElement(Notice, { key: 'notice' }));
        return React.createElement('div', { style: S.wrap },
          React.createElement('div', { style: S.intro }, t('section.intro')),
          rows);
      }

      function apply(ctx) {
        try {
          ctx.slots.inject('settings.section', () => ctx.slots.register({
            name: 'settings.section',
            id: 'one-word-gold',
            order: 40,
            label: t('section.title'),
            locale: NS,
          }, Section));
        } catch (error) {
          console.warn('[one-word-gold] settings section failed', error && error.message);
        }
        // 设置导航图标：registration id 必须等于上面的 section id。
        try {
          ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
            name: 'settings.section.icon',
            id: 'one-word-gold',
            order: 40,
          }, SettingsIcon));
        } catch (error) {
          console.warn('[one-word-gold] settings icon failed', error && error.message);
        }
      }

      return { apply };
    })());

