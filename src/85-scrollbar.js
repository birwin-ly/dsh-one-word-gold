    // ===== 右侧滚动条：默认宽度 2 倍 =====
    // 会话区最右侧那根可以上下拖的滚动条按「原始宽度 × 2」加宽。
    // 原始宽度只在第一次量一次并记在元素上：量之前先把自己的样式撤掉，否则
    // 第二次量到的是已经加宽后的宽度，会一路翻倍越滚越大。
    parts.push((() => {
      const STYLE_ID = 'dsh-one-word-gold-scrollbar';
      const MARK = 'data-owg-scrollbar';
      const BASE_ATTR = 'data-owg-scrollbar-base';
      const FACTOR = 2;
      // 覆盖式滚动条量不出宽度时的兜底值（Chromium 经典滚动条约 15px）。
      const FALLBACK = 8;
      // 正常滚动条不会超过这个宽度；量出来更大说明拿到的是整个容器的宽度。
      const MAX_PLAUSIBLE = 40;

      function measure(element) {
        const style = window.getComputedStyle(element);
        const borders = (Number.parseFloat(style.borderLeftWidth) || 0) + (Number.parseFloat(style.borderRightWidth) || 0);
        const width = element.offsetWidth - element.clientWidth - borders;
        return width > 0 ? width : 0;
      }

      // 量「没被我们改过」的原始宽度：先清空自己的样式，强制回流，再量回来。
      function baseWidth(element) {
        if (element.clientWidth <= 0) return 0; // 还没布局，等下一次调度
        const styleElement = document.getElementById(STYLE_ID);
        const saved = styleElement ? styleElement.textContent : null;
        if (styleElement) styleElement.textContent = '';
        void element.offsetWidth;
        const natural = measure(element);
        if (styleElement && saved !== null) styleElement.textContent = saved;
        if (natural > MAX_PLAUSIBLE) return 0; // 量到了容器宽度，不可信
        return natural > 0 ? natural : FALLBACK;
      }

      function installStyle(px) {
        let style = document.getElementById(STYLE_ID);
        if (!style) {
          style = document.createElement('style');
          style.id = STYLE_ID;
          document.head.appendChild(style);
        }
        const radius = Math.max(2, Math.round(px / 2));
        const next = [
          `[${MARK}] { scrollbar-width: auto; }`,
          `[${MARK}]::-webkit-scrollbar { width: ${px}px; height: ${px}px; }`,
          `[${MARK}]::-webkit-scrollbar-thumb { border-radius: ${radius}px; }`,
        ].join('\n');
        if (style.textContent !== next) style.textContent = next;
      }

      // 自检：样式装上后重新量一遍。量不到目标宽度，说明 ::-webkit-scrollbar 根本
      // 没生效（覆盖式滚动条会彻底忽略这个伪元素，或者样式被 scrollbar-width /
      // scrollbar-color 顶掉）。每页只报一次，附上现场数据，方便定位是哪一种。
      let verified = false;
      function verify(element, target) {
        if (verified) return;
        verified = true;
        const actual = measure(element);
        const style = window.getComputedStyle(element);
        const styleElement = document.getElementById(STYLE_ID);
        const payload = {
          ok: actual >= target - 1,
          scrollable: element.scrollHeight > element.clientHeight + 4,
          target,
          actual,
          natural: Number.parseFloat(element.getAttribute(BASE_ATTR) || '') || 0,
          offsetW: element.offsetWidth,
          clientW: element.clientWidth,
          scrollH: element.scrollHeight,
          clientH: element.clientHeight,
          overflowY: style.overflowY,
          scrollbarWidth: style.scrollbarWidth || '',
          scrollbarColor: style.scrollbarColor || '',
          tag: element.tagName,
          cls: String(element.className || '').slice(0, 48),
          hasAttr: element.hasAttribute('data-conversation-scroll'),
          css: styleElement ? styleElement.textContent.slice(0, 160) : '(no style element)',
        };
        try {
          if (!payload.ok) {
            fetch(`/one-word-gold/client-error?where=scrollbar-probe&message=${encodeURIComponent(JSON.stringify(payload))}`).catch(() => {});
          }
        } catch { /* diagnostics must never throw */ }
      }

      function applyWidth() {
        const element = transcriptScroller({ scrollable: false });
        if (!element) return;
        if (!element.hasAttribute(MARK)) element.setAttribute(MARK, '');
        let base = Number.parseFloat(element.getAttribute(BASE_ATTR) || '');
        if (!Number.isFinite(base) || base <= 0) {
          base = baseWidth(element);
          if (base <= 0) return; // 量不到就等下一次调度，不写任何样式
          element.setAttribute(BASE_ATTR, String(base));
        }
        const target = Math.max(1, Math.round(base * FACTOR));
        installStyle(target);
        verify(element, target);
      }

      function apply(ctx) {
        let timer = 0;
        let observer = null;
        let watchedParent = null;

        // 只盯滚动容器的父节点、且只看直接子节点：会话切换会把滚动容器整个换掉，
        // 这一步能立刻发现；而流式输出是在容器内部追加节点，不会惊动这个观察器。
        // 之前这里监听的是 document.body 的整棵子树，每个 token 都会唤醒回调。
        function watchParent() {
          const element = document.querySelector(`[${MARK}]`) || transcriptScroller({ scrollable: false });
          if (!element) return;
          const parent = element.parentElement;
          if (!parent || parent === document.body) return;
          if (watchedParent === parent && observer) return;
          if (observer) observer.disconnect();
          watchedParent = parent;
          if (typeof MutationObserver !== 'function') return;
          observer = new MutationObserver(schedule);
          observer.observe(parent, { childList: true });
        }

        const schedule = () => {
          if (timer) return;
          timer = window.setTimeout(() => {
            timer = 0;
            applyWidth();
            watchParent();
          }, 150);
        };

        ctx.effect(() => {
          applyWidth();
          watchParent();
          // 第一帧常常还没布局，补几次；会话还没渲染出来时也有机会补上。
          const retries = [80, 400, 1200].map((delay) => window.setTimeout(() => {
            applyWidth();
            watchParent();
          }, 150));

          // 保活。启动那几次补装如果全部落在「容器还没有布局」的时刻（窗口最小化、
          // 会话还在加载、切回旧会话），applyWidth 会直接返回、什么都不写；而观察器
          // 只盯父节点的直接子节点，流式输出惊动不了它，于是这一次错过就再也补不上，
          // 用户看到的就是「滚动条又变回细的」。这里每 1.5 秒做一次极廉价的补装：
          // 只有标记或样式丢了才真正重算，正常情况只是两次 querySelector。
          const keepAlive = window.setInterval(() => {
            const element = transcriptScroller({ scrollable: false });
            if (!element) return;
            if (!element.hasAttribute(MARK) || !document.getElementById(STYLE_ID)) applyWidth();
          }, 1500);

          const onVisible = () => { if (!document.hidden) schedule(); };
          document.addEventListener('visibilitychange', onVisible);
          window.addEventListener('resize', schedule);
          return () => {
            window.removeEventListener('resize', schedule);
            document.removeEventListener('visibilitychange', onVisible);
            window.clearInterval(keepAlive);
            for (const handle of retries) window.clearTimeout(handle);
            if (timer) window.clearTimeout(timer);
            if (observer) observer.disconnect();
            watchedParent = null;
            const marked = document.querySelector(`[${MARK}]`);
            if (marked) {
              marked.removeAttribute(MARK);
              marked.removeAttribute(BASE_ATTR);
            }
            const style = document.getElementById(STYLE_ID);
            if (style) style.remove();
          };
        }, 'one-word-gold: wider scrollbar');
      }

      return { apply };
    })());

