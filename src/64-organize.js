    // ===== 整理工作区（按钮已隐藏，功能保留） =====
    // 按钮按要求收起：不再往「更多操作」里挂菜单项。功能本身完整保留 ——
    // 宿主路由 /one-word-gold/workspace-organize 不动，客户端调用逻辑照旧，
    // 需要时在开发者工具里执行 window.__oneWordGold.organize() 即可触发。
    // 规则不变：工作区根目录里不属于交付物的文件移入 归档/<类>，目录与点文件不动。
    parts.push((() => {
      // 设置里的按钮不带会话 id，这里从当前会话区域补上；宿主路由要求合法
      // sessionId 才能定位工作区根目录。
      function activeSessionId() {
        const node = document.querySelector(`${DOM.conversation}[data-conversation-session]`);
        return node ? node.getAttribute('data-conversation-session') || '' : '';
      }

      async function organize(sessionId) {
        const id = sessionId || activeSessionId();
        if (!id) throw new Error(t('organize.noSession'));
        const response = await fetch('/one-word-gold/workspace-organize', {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ sessionId: id }),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok || !body.ok) throw new Error(body.error || String(response.status));
        const moved = Array.isArray(body.moved) ? body.moved.length : 0;
        const errors = Array.isArray(body.errors) ? body.errors.length : 0;
        const summary = moved === 0
          ? t('organize.empty')
          : t('organize.moved', { n: moved }) + (errors > 0 ? ` (${errors} ${t('organize.failedCount')})` : '');
        console.log('[one-word-gold]', summary);
        return { moved, errors, summary };
      }

      function apply(ctx) {
        const merged = Object.assign({}, window.__oneWordGold, { organize });
        window.__oneWordGold = merged;
        ctx.effect(() => () => {
          if (window.__oneWordGold === merged) {
            if (merged.organize === organize) {
              const rest = Object.assign({}, merged);
              delete rest.organize;
              if (Object.keys(rest).length === 0) delete window.__oneWordGold;
              else window.__oneWordGold = rest;
            }
          }
        }, 'one-word-gold: organize api');
      }

      return { apply };
    })());

