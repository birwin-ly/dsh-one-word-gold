    // ===== 设置快捷键兜底：Ctrl+, 没反应时自己把设置打开 =====
    // DSH 自己注册了 settings.open（账号菜单里的「设置」写着 Ctrl+,），但这个版本
    // 按下后不会打开面板。这里在捕获阶段监听，先于任何 stopPropagation 拿到事件，
    // 再走真实入口「账号菜单 → 设置」打开；DSH 真处理了就不重复打开。
    // 只认桌面端的默认组合 Ctrl+,：Ctrl+Alt+, 是网页端变体，在桌面端不是默认键，
    // 不做额外绑定，免得和用户自己的快捷键冲突。
    parts.push((() => {
      const isComma = (event) => event.code === 'Comma' || event.key === ',' || event.key === '、';
      // keydown 与 keyup 共用：DSH 若在 keydown 的捕获阶段把事件 stopPropagation
      // 掉，keyup 仍会到达这里，所以两条通道都挂，用时间去重避免开两次。
      let lastTry = 0;
      function tryOpen() {
        const now = Date.now();
        if (now - lastTry < 250) return;
        lastTry = now;
        // 不因为 defaultPrevented 直接放弃：DSH 可能只做了 preventDefault 却没打开面板。
        window.setTimeout(() => {
          if (settingsDialogOpen()) return;
          openSettingsPanel();
        }, 80);
      }
      function onKey(event) {
        if (!(event.ctrlKey || event.metaKey)) return;
        // Alt / Shift 组合留给别的用途，这里只认裸 Ctrl+,。
        if (event.altKey || event.shiftKey) return;
        if (!isComma(event)) return;
        tryOpen();
      }
      function apply(ctx) {
        ctx.effect(() => {
          window.addEventListener('keydown', onKey, true);
          window.addEventListener('keyup', onKey, true);
          return () => {
            window.removeEventListener('keydown', onKey, true);
            window.removeEventListener('keyup', onKey, true);
          };
        }, 'one-word-gold: settings shortcut fallback');
      }
      return { apply };
    })());

