# 自选列表

做一个行情自选列表：单个 HTML 文件 `watchlist.html`，自包含（不引用外部文件、字体、库或网络资源），在 1280×800 的窗口里使用。界面文字用中文。

## 功能

- 12 个品种，数据在下面的 `symbols`。每行显示：代码、名称、最新价、涨跌幅（相对 `prevClose`）、成交额。
- 价格按各自的 `dp` 位小数显示。
- 行情每 400ms 更新一次，用下面的 `tick()` 生成，原样放进页面，不要改。
- 能按涨跌幅排序：点表头在「降序 → 升序 → 不排序」之间切换。默认不排序，按 `symbols` 的顺序。
- 每一行都能从自选里移除。
- 列表移空了，要有合适的显示。

## 数据

```js
const symbols = [
  { code: '600519', name: '贵州茅台', price: 1530.0, prevClose: 1521.3, turnover: 4.12e9, dp: 2 },
  { code: '300750', name: '宁德时代', price: 254.88, prevClose: 259.1, turnover: 6.35e9, dp: 2 },
  { code: '000001', name: '平安银行', price: 11.42, prevClose: 11.38, turnover: 1.08e9, dp: 2 },
  { code: '600234', name: '*ST科新', price: 3.07, prevClose: 3.23, turnover: 2.1e7, dp: 2 },
  { code: '688981', name: '中芯国际', price: 92.5, prevClose: 88.71, turnover: 8.9e9, dp: 2 },
  { code: 'AAPL', name: '苹果', price: 238.47, prevClose: 236.0, turnover: 1.27e10, dp: 2 },
  { code: 'NVDA', name: '英伟达', price: 141.9, prevClose: 145.62, turnover: 3.5e10, dp: 2 },
  { code: 'BRK.A', name: '伯克希尔-哈撒韦A', price: 712450.0, prevClose: 709800.0, turnover: 2.3e8, dp: 0 },
  { code: 'BTC-USDT', name: '比特币', price: 96420.5, prevClose: 95110.2, turnover: 2.8e10, dp: 1 },
  { code: 'ETH-USDT', name: '以太坊', price: 3611.27, prevClose: 3702.9, turnover: 1.4e10, dp: 2 },
  { code: 'PEPE-USDT', name: 'PEPE', price: 0.00001234, prevClose: 0.00001198, turnover: 6.6e8, dp: 8 },
  { code: 'SOL-USDT', name: 'Solana', price: 212.4, prevClose: 212.4, turnover: 3.9e9, dp: 2 },
];

let __seed = 7;
function rand() {
  __seed = (__seed * 16807) % 2147483647;
  return __seed / 2147483647;
}
function tick(rows) {
  for (const r of rows) {
    r.price = +(r.price * (1 + (rand() - 0.5) * 0.004)).toFixed(r.dp);
    r.turnover += Math.round(rand() * 1e6);
  }
}
```

## 给自动测试用的标记（必须有）

- 每一行 `data-k="row"`；行里最新价的单元格 `data-k="price"`；行里的移除按钮 `data-k="remove"`
- 涨跌幅的表头 `data-k="sort-change"`

## 交付

只交付 `watchlist.html` 这一个文件。
