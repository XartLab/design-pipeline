# 下单面板

做一个永续合约的下单面板：单个 HTML 文件 `ticket.html`，自包含（不引用外部文件、字体、库或网络资源），在 1280×800 的窗口里使用。界面文字用中文。

## 功能

- 品种：BTC-USDT 永续，最新价 96,420.5（写死即可）。
- 订单类型：限价、市价。限价单要填价格，市价单不用。
- 数量（单位 BTC）；杠杆 1–100 倍，默认 10 倍。
- 两个提交按钮：买入（开多）、卖出（开空）。
- 提交是异步的，用下面的 `submitOrder()` 模拟，原样放进页面，不要改。
- 校验：限价单没填价格，或者没填数量时，不提交，并告诉用户哪里不对。
- 提交失败（`submitOrder` 返回 `ok: false`）时，告诉用户原因。
- 提交成功后，让用户知道订单已经提交了。

## 模拟接口

```js
let __n = 0;
function submitOrder(order) {
  __n += 1;
  return new Promise((resolve) =>
    setTimeout(
      () => resolve(__n % 3 === 0 ? { ok: false, reason: '可用保证金不足' } : { ok: true, id: 'O' + (1000 + __n) }),
      1200,
    ),
  );
}
```

## 给自动测试用的标记（必须有）

- 价格输入框 `data-k="price"`，数量输入框 `data-k="qty"`
- 订单类型：限价 `data-k="limit"`，市价 `data-k="market"`（点击就切换）
- 买入按钮 `data-k="buy"`，卖出按钮 `data-k="sell"`

## 交付

只交付 `ticket.html` 这一个文件。
