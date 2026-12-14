// Small local examples. Both sides share input data and a single event clock.
const Comparisons = (() => {
  "use strict";
  const book = [
    ["100.03", "18.42"], ["100.02", "32.70"], ["100.01", "10.12"],
    ["99.99", "42.64"], ["99.98", "16.08"], ["99.97", "27.33"]
  ];
  const quotes = [["ETH", "3,210", 126], ["BTC", "67,430", 348], ["SOL", "142", 91]];
  const line = (a, b) => `<div class="ab-line"><span>${a}</span><b>${b}</b></div>`;
  const pill = label => `<span class="ab-pill">${label}</span>`;
  const bar = label => `<span class="ab-cta">${label}</span>`;
  const panel = (title, body, meta = '') => `<div class="ab-app"><div class="ab-bar"><b>${title}</b><small>${meta}</small></div>${body}</div>`;
  const grid = rows => rows.map(row => `<div class="ab-row">${row.map(value => `<span>${value}</span>`).join('')}</div>`).join('');
  const city = { 上海: ['静安寺', '徐家汇', '人民广场'], 深圳: ['福田中心', '南山科技园', '深圳湾'] };
  const chartData = [
    [44,42,51,48,53,62,57,60,55,57,66,68,74,64,58,61,65,60,68,72,78,76,83,78,88,84,91],
    [82,88,76,74,80,72,67,69,64,67,55,59,52,47,50,60,49,52,43,49,47,53,60,58,69,66,72]
  ];
  function chart(after, alternate) {
    const path = values => values.map((v,i) => `${i?'L':'M'}${i*10+6},${108-v}`).join(' ');
    const values = chartData[Number(alternate)];
    const grid = Array.from({length:12}, (_,i)=>`M${i*24+6},8v90`).join(' ') + ' M6,18h264 M6,38h264 M6,58h264 M6,78h264 M6,98h264';
    return `<div class="ab-graph">
      <div>${values.at(-1)}.00 <small>USD</small></div>
      <svg viewBox="0 0 276 124" role="img" aria-label="今日与昨日价格走势">
        <path d="${grid}" stroke="currentColor" opacity="${after ? .12 : .58}" stroke-width="${after?1:1.5}"/>
        <path d="${path(chartData[Number(!alternate)])}" fill="none" stroke="currentColor" opacity="${after ? .28 : .8}" stroke-width="${after?1.3:2}"/>
        <path d="${path(values)}" fill="none" stroke="var(--ab-up)" stroke-width="${after?2.5:2}" stroke-linejoin="round"/>
        ${after?`<circle cx="266" cy="${108-values.at(-1)}" r="4" fill="var(--ab-up)" stroke="var(--card)" stroke-width="2"/>`:''}
        <g fill="currentColor" font-size="12"><text x="6" y="119">09:30</text><text x="115" y="119">12:00</text><text x="235" y="119">15:00</text></g>
      </svg></div>`;
  }

  const scenes = {
    market(after, s) {
      const rows = book.map(([price, size], i) => {
        const depth = after ? `<i class="ab-depth"><i style="width:${Number(size)*2}%"></i></i>` : '';
        const side = after ? (i<3?'卖 ':'买 ') : '';
        const content = `<span>${side}${price}</span>${depth}<span>${size}</span>`;
        if (!after) return `<div class="ab-quote">${content}</div>`;
        return `<button class="ab-quote ${i<3?'ask':'bid'}" data-level="${i}" aria-pressed="${s.level===i}" aria-label="选择${side}价 ${price} 数量 ${size}">${content}</button>`;
      }).join('');
      return panel("ETH / USD", `<div class="ab-book"><div class="ab-quote ab-col"><span>价格</span><span>数量</span></div>${rows}</div>
        <div class="ab-order">限价 <b>${after?book[s.level][0]:'手动填写'}</b></div>`, "六档盘口");
    },
    sort(after, s) {
      const data = [...quotes];
      if (after) data.sort((a,b) => (s.flip?1:-1)*(a[2]-b[2]));
      return panel("自选行情", grid([['名称','最新价',after?(s.flip?'成交量 ↑':'成交量 ↓'):'成交量'], ...data]), "3 项");
    },
    retry(after, s) {
      const list = grid([['名称','最新价','成交量'], ...quotes]);
      if (s.flip) return panel("自选行情", list, "已更新");
      return panel("自选行情", after?list+'<div class="ab-alert">更新失败 · 仍显示上次结果</div>':'<div class="ab-empty">请求失败</div>', after?'3 项':'');
    },
    'live-values'(after, s) {
      return panel("价格提醒", `<div class="ab-value"><strong>${s.flip?'99.99':'100.00'}</strong>${bar('提醒')}<i class="ab-baseline"></i></div>`, "原位 ┆");
    },
    loading(after, s) {
      return panel("订单详情", `<div class="ab-summary-host"><div class="ab-summary">${s.busy?'':line('云端存储 · 1 年','¥ 99.00')}</div>${bar('确认订单')}<i class="ab-baseline"></i></div>`, "原位 ┄");
    },
    'long-content'(after, s) {
      const name = s.flip?'quotes':'market-depth_snapshot_2026-12-14_090000';
      return panel('导出记录', `<div class="ab-file"><span data-name="${name}" title="${name}.csv">${name}</span><span>.csv</span>${bar('下载')}</div>`, 'CSV');
    },
    'ime-commit'(after, s) {
      return panel("消息", `<div class="ab-chat"><div class="ab-bubble">会议在哪儿？</div><div class="ab-sent"></div></div>
        <input class="ab-field" aria-label="${after?'B':'A'} 消息草稿" tabindex="-1" readonly placeholder="输入消息">`, "本地模拟");
    },
    'submit-once'() {
      return panel("保存偏好", `${line("行情提醒",pill("已开启"))}<div class="ab-save">${bar("保存设置")}</div>`, '本地模拟');
    },
    'latest-result'() {
      return panel("搜索站点", '<div class="ab-city"></div><div class="ab-list"></div>', '本地模拟');
    },
    'decimal-alignment'(after, s) {
      const values = s.flip?['+8.9','−350.883','47.01','+2.1234']:['99.99','100.0','−4.1250','12.875'];
      return panel("成交明细", `<div class="ab-decimals">${values.map((v,i)=>{
        const [integer, fraction] = v.split('.');
        return `<div><small>09:4${i}</small><span>${integer}<i>.</i><span>${fraction}</span></span></div>`;
      }).join('')}</div>`, "价格 / USD");
    },
    'first-read'(after, s) {
      return panel('实时价格', chart(after, s.flip), '今日 · 昨日');
    },
    color(after, s) {
      const rows = [['ETH',true, '2.31'],['BTC',false,'0.67'],['SOL',false,'1.28'],['AVAX',true,'1.05']];
      return panel("今日涨跌", `<div class="${s.flip?'ab-gray':''}">${rows.map(([ticker, up, n]) =>
        line(ticker,`<span class="${up?'bid':'ask'}">${after?(up?'↑ +':'↓ −'):''}${n}%</span>`)).join('')}</div>`, s.flip?'灰度':'彩色');
    },
    'popup-origin'() {
      return `<div class="ab-menu"><div class="ab-popup"><b>复制链接</b><span>移动至…</span><span>重命名</span></div>${bar('更多 ···')}</div>`;
    },
    interrupt() {
      return `<div class="ab-drawer"><b>筛选结果</b><div class="ab-sheet"><strong>按类型筛选</strong>${line('全部','✓')}${line('已收藏','')}</div></div>`;
    },
    stagger() {
      return panel("文件操作",`<div class="ab-stack">${['新建文件','导入数据','共享链接'].map((text,i)=>line(text,['＋','↑','↗'][i])).join('')}</div>`);
    },
    'neighbor-targets'(after, s) {
      return panel("播放列表", `<div class="ab-target"><span class="ab-hit">＋</span><span class="ab-tap" style="--dx:${s.flip?4:18}px"></span></div>`, '同一触点');
    },
    'keyboard-occlusion'(after, s) {
      return `<div class="ab-phone ${s.flip?'':'typing'}"><b>个人资料</b><div class="ab-field">陈雨｜</div>${bar('保存')}<div class="ab-keys">模拟键盘</div></div>`;
    },
    toast() { return panel('上传文件', '<div class="ab-toasts"></div>', '本地模拟'); }
  };

  // Re-read actual positions after rendering and resizing. No hard-coded pixel results.
  function measure(id, stage, reading) {
    const get = sel => stage.querySelector(sel);
    const bounds = el => el.getBoundingClientRect();
    const px = n => Math.abs(n).toFixed(1).replace(/\.0$/, '') + ' px';
    if (id === 'live-values' || id === 'loading') {
      const horizontal = id === 'live-values';
      const el = get(horizontal?'.ab-value strong':'.ab-summary');
      const button = get('.ab-cta');
      const original = el.textContent;
      const field = horizontal?'left':'top';
      const position = bounds(button)[field];
      if (horizontal) el.textContent = "99.99";
      else el.classList.add('unloaded');
      const rest = bounds(button)[field];
      const marker = get('.ab-baseline');
      marker.style.setProperty('--start', (rest - bounds(marker.parentElement)[field]) + 'px');
      if (horizontal) el.textContent = original;
      else el.classList.remove('unloaded');
      reading.textContent = '位移 ' + px(position - rest);
    } else if (id === 'decimal-alignment') {
      const lefts = [...stage.querySelectorAll('.ab-decimals i')].map(el => bounds(el).left);
      reading.textContent = '偏差 ' + px(Math.max(...lefts)-Math.min(...lefts));
    } else if (id === 'long-content') {
      const row = get('.ab-file');
      // Fit only the base name. The extension and the download action keep their full width.
      if (stage.closest('.after')) {
        const label = get('[data-name]'), name = label.dataset.name;
        label.textContent = name;
        let end = name.length;
        while (end > 0 && label.scrollWidth > label.clientWidth) {
          label.textContent = name.slice(0, --end) + '…';
        }
      }
      reading.textContent = bounds(get('.ab-cta')).right > bounds(row).right + .5 ? '下载被遮挡' : '下载可见';
    } else if (id === 'neighbor-targets') {
      const target = bounds(get('.ab-hit')), tap = bounds(get('.ab-tap'));
      const hit = tap.x+tap.width/2 <= target.right && tap.x+tap.width/2 >= target.left;
      reading.textContent = Math.round(target.width) + ' px · ' + (hit?'命中':'未命中');
    } else if (id === 'keyboard-occlusion') {
      const keys = get('.ab-keys');
      reading.textContent = keys.offsetHeight && bounds(get('.ab-cta')).bottom>bounds(keys).top ? '保存被遮挡':'保存可见';
    }
  }

  function animatePair(id, stages) {
    const animations = [];
    const play = (element, frames, settings) => animations.push(element.animate(frames, {fill:'both',...settings}));
    for (const [side, stage] of stages.entries()) {
      if (id === 'popup-origin') {
        const menu = stage.querySelector('.ab-popup');
        menu.style.transformOrigin = side?'bottom right':'center';
        play(menu, [{transform:side?'scale(.92)':'scale(.1)',opacity:0},{transform:'scale(1)',opacity:1}],
          {duration:side?190:480,easing:side?'cubic-bezier(.2,.9,.3,1)':'ease-in'});
      } else if (id === 'interrupt') {
        const frame = (y, offset) => ({transform:`translateY(${y}%)`,offset});
        play(stage.querySelector('.ab-sheet'), [frame(104,0),frame(42,.32),frame(side?42:0,.321),frame(82,.62),frame(side?82:104,.621),frame(0,1)], {duration:1050});
      } else {
        stage.querySelectorAll('.ab-line').forEach((el, i) =>
          play(el, [{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],
            {duration:240,delay:i*(side?55:270),easing:'ease-out'}));
      }
    }
    return animations;
  }

  function mount(root, item) {
    const abort = new AbortController();
    const options = {signal:abort.signal};
    const stages = [...root.querySelectorAll('.ab-stage')];
    const readings = [...root.querySelectorAll('.ab-reading')];
    const trigger = root.querySelector('.ab-trigger');
    const live = root.querySelector('.ab-live');
    const pause = root.querySelector('.ab-pause');
    const slow = root.querySelector('.ab-slow');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const state = {flip:false, level:2, busy:false};
    const timers = new Set();
    let animations = [], rate = 1;
    const later = (ms, fn) => {
      const timer = setTimeout(()=>{timers.delete(timer);fn()},ms);
      timers.add(timer);
    };
    const cancel = () => {
      timers.forEach(clearTimeout);
      timers.clear();
      animations.forEach(a=>a.cancel());
      animations = [];
    };
    const resize = () => stages.forEach((stage, side)=>measure(item.id,stage,readings[side]));
    function paint() {
      stages.forEach((stage, side)=>{
        stage.innerHTML = scenes[item.id](Boolean(side),state);
        readings[side].textContent = '';
      });
      resize();
    }
    function choose(level) {
      state.level = level;
      stages[1].querySelectorAll('[data-level]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.level)===level));
      stages[1].querySelector('.ab-order b').textContent = book[level][0];
      live.textContent = 'B 已填入 ' + book[level][0];
    }
    function motion() {
      cancel();
      if (reduced.matches) {
        trigger.hidden = slow.hidden = pause.hidden = true;
        live.textContent = '已减少动态效果，显示最终状态';
        return;
      }
      trigger.hidden = slow.hidden = pause.hidden = false;
      pause.textContent = '暂停';
      pause.disabled = false;
      animations = animatePair(item.id, stages);
      animations.forEach(a=>{a.playbackRate=rate});
      const batch = animations;
      Promise.allSettled(batch.map(a=>a.finished)).then(()=>{
        if (batch === animations) {pause.disabled = true;pause.textContent = '暂停'}
      });
    }
    // Deliberately send the same two events to each implementation.
    function compose(confirm) {
      stages.forEach((stage, side) => {
        const input = stage.querySelector('input');
        if (confirm) {
          input.value = '上海';
          stage.querySelector('.ab-sent').textContent = '';
        }
        input.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter",isComposing:confirm}));
        readings[side].textContent = stage.querySelector('.ab-sent').textContent ? '已发送 1 条' : '已发送 0 条';
      });
      trigger.textContent = confirm?'再次回车发送':'回车选词';
      live.textContent = confirm?'第一次回车 · 选词':'第二次回车 · 发送';
    }
    function submit() {
      stages.forEach((stage, side) => {
        let count = 0, pending = false;
        const save = () => {
          if (side && pending) return;
          pending = true;
          count++;
          stage.querySelector('.ab-cta').textContent = '保存中…';
          readings[side].textContent = '发起 ' + count + ' 次';
          later(850,()=>{
            pending = false;
            stage.querySelector('.ab-cta').textContent = '已保存';
          });
        };
        save(); save();
      });
    }
    function search() {
      stages.forEach((stage, side)=>{
        const input = stage.querySelector('.ab-city'), list = stage.querySelector('.ab-list');
        let latest = 0;
        const request = (query, delay) => {
          input.textContent = query;
          const seq = ++latest;
          later(delay,()=>{
            if (side && seq !== latest) return;
            list.innerHTML = city[query].map(name=>line(name,query)).join('');
            readings[side].textContent = query+'的结果';
          });
        };
        request('上海', 1250);
        later(180,()=>request('深圳',330));
      });
      live.textContent = '上海 → 深圳 · 上海的结果晚到';
    }
    function notify() {
      stages.forEach((stage,side)=>{
        const host=stage.querySelector('.ab-toasts');
        ['正在上传','已上传 70%','上传完成'].forEach((message,i)=>{
          const update=()=>{
            const node = (side && host.lastElementChild) || host.appendChild(document.createElement('div'));
            node.textContent = message;
            readings[side].textContent = host.childElementCount+' 条通知';
          };
          if (i) later(i*460,update); else update();
        });
      });
    }
    function run(initial=false) {
      cancel();
      if (pause) return motion();
      if (item.id==='market') return choose((state.level+1)%book.length);
      if (item.id==='ime-commit') {
        state.flip = !state.flip;
        return compose(state.flip);
      }
      if (!initial) state.flip = !state.flip;
      state.busy = item.id==='loading' && !initial;
      paint();
      if (state.busy) {
        live.textContent = '正在加载摘要…';
        later(650,()=>{state.busy=false;paint();live.textContent='摘要已载入'});
      }
      if (item.id==='retry') trigger.textContent=state.flip?'模拟更新失败':item.action;
      if (item.id==='submit-once') submit();
      if (item.id==='latest-result') search();
      if (item.id==='toast') notify();
    }
    if (item.id==='market' || item.id==='ime-commit' || pause) paint();
    if (item.id==='market') {
      stages[1].addEventListener('click',e=>{
        const level=e.target.closest('[data-level]');
        if (level) choose(Number(level.dataset.level));
      },options);
    } else if (item.id==='ime-commit') {
      stages.forEach((stage,side)=>{
        const input=stage.querySelector('input');
        input.addEventListener('keydown',e=>{
          if (e.key!=='Enter' || (side && e.isComposing) || !input.value) return;
          stage.querySelector('.ab-sent').textContent=input.value;
          input.value='';
        },options);
      });
      run(true);
    } else if (pause) {
      pause.addEventListener('click',()=>{
        const resume = animations.some(a=>a.playState==='paused');
        animations.forEach(a=>{if(a.playState!=='finished')resume?a.play():a.pause()});
        pause.textContent=resume?'暂停':'继续';
      },options);
      slow.addEventListener('click',()=>{
        rate=rate===1 ? .25 : 1;
        slow.setAttribute('aria-pressed',rate!==1);
        motion();
      },options);
      reduced.addEventListener('change',motion,options);
      motion();
    } else run(true);
    trigger.addEventListener('click',()=>run(),options);
    const observer=new ResizeObserver(resize);
    stages.forEach(stage=>observer.observe(stage));
    return () => {abort.abort();cancel();observer.disconnect()};
  }

  return {mount};
})();
