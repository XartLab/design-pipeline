# 均线策略参数探索

做一个回测参数探索页：单个 HTML 文件 `explorer.html`，自包含（不引用外部文件、字体、库或网络资源），在 1280×800 的窗口里使用。界面文字用中文。

用户在研究一个双均线交叉策略：快线上穿慢线时做多，下穿时平仓。他想弄清楚参数是怎么影响结果的。

## 功能

- 价格序列和回测函数在下面，原样放进页面，不要改。
- 用户能调快线周期（2–50）和慢线周期（5–200）。快线必须小于慢线。
- 要显示：权益曲线、总收益、最大回撤、交易次数。
- 帮用户看清参数和结果之间的关系。具体怎么做，你来定。

## 代码

```js
function prices(n = 750) {
  let s = 42, p = 100;
  const out = [];
  for (let i = 0; i < n; i++) {
    s = (s * 16807) % 2147483647;
    const u = s / 2147483647;
    p *= 1 + (u - 0.5) * 0.04 + 0.0003 * Math.sin(i / 40);
    out.push(+p.toFixed(2));
  }
  return out;
}

function sma(px, n, i) {
  if (i + 1 < n) return NaN;
  let t = 0;
  for (let k = i - n + 1; k <= i; k++) t += px[k];
  return t / n;
}

function backtest(px, fast, slow) {
  let cash = 1, units = 0, trades = 0, peak = 1, maxDrawdown = 0;
  const equity = [];
  for (let i = 0; i < px.length; i++) {
    const f = sma(px, fast, i), s = sma(px, slow, i);
    const fp = sma(px, fast, i - 1), sp = sma(px, slow, i - 1);
    if (fp <= sp && f > s && units === 0) { units = cash / px[i]; cash = 0; trades++; }
    else if (fp >= sp && f < s && units > 0) { cash = units * px[i]; units = 0; trades++; }
    const eq = cash + units * px[i];
    equity.push(eq);
    peak = Math.max(peak, eq);
    maxDrawdown = Math.max(maxDrawdown, 1 - eq / peak);
  }
  return { equity, totalReturn: equity[equity.length - 1] - 1, maxDrawdown, trades };
}
```

## 给自动测试用的标记（必须有）

- 快线周期的输入 `data-k="fast"`，慢线周期的输入 `data-k="slow"`（用 `input`，range 或 number 都行）
- 显示总收益数字的元素 `data-k="return"`

## 交付

只交付 `explorer.html` 这一个文件。
