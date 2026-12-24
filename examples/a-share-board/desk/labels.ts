// KatanaUI 里图表和表的文字由调用方给，这里是看板用的一套。
import type { MarketHeatmapLabels, LimitLadderLabels } from '../src/quant/index.ts'

export const HEAT_LABELS: MarketHeatmapLabels = {
  sizeBy: '大小', colorBy: '颜色', view: '视图', grouped: '按题材', flat: '不分', all: '全部', other: '其他', price: '价格', group: '题材', summary: { count: '只数', up: '上涨', down: '下跌' },
  segment: (range) => `隐藏或显示 ${range} 的格子`, list: '云图', empty: '没有数据',
}
export const LADDER_LABELS: LimitLadderLabels = {
  board: '板', promoted: (done, total) => `晋级 ${done}/${total}`, count: (n) => `${n} 只`, status: { sealed: '封住', broken: '炸板', down: '跌停', none: '没涨停' },
  columns: { name: '名称', change: '涨跌', firstSeal: '首封', sealAmount: '封单', opens: '开板', industry: '题材' },
  summary: { sealed: '涨停', highest: '最高板', promoteRate: '晋级率', firstBoard: '首板', twoPlus: '2 板以上', completeness: '完整度' }, list: '连板梯队', empty: '还没有涨停',
}
export const MATRIX_LABELS = {
  grid: '题材每天几只涨停', theme: '题材', rank: (n: number) => `#${n}`,
  cell: (row: { name: string }, date: string, count: number | null, rank: number | null) => (count === null ? `${row.name} ${date}：没有数据` : `${row.name} ${date}：涨停 ${count} 只，第 ${rank}`),
  legend: { low: '少', high: '多' }, empty: '没有数据',
}
export const REASON_LABELS = {
  list: '涨停原因', filter: '只看一个题材', clear: '清除', count: (n: number) => `${n} 只`, highest: (n: number) => `最高 ${n} 板`, board: (n: number) => (n === 1 ? '首板' : `${n} 板`),
  columns: { name: '名称', board: '连板', change: '涨跌', firstSeal: '首封', sealAmount: '封单', turnover: '成交', tags: '原因' }, empty: '没有涨停',
}
export const NET_LABELS = {
  list: '龙虎榜', columns: { name: '名称', change: '涨跌', net: '净买', buy: '买入', sell: '卖出' }, seats: { buy: '买入前五', sell: '卖出前五' }, institution: '机构', scale: (m: number) => `满格 ${(m / 1e8).toFixed(1)} 亿`, empty: '没有上榜',
}
export const CYCLE_LABELS = {
  title: '情绪周期', score: '情绪分', gauge: '温度', trend: '近 60 天', band: '阶段', metrics: '分项', current: '现在', empty: '没有数据',
  streak: (n: number) => `第 ${n} 天`, average: (a: string, m: number) => `平均 ${a} 天，最长 ${m} 天`, overAverage: '比平均久了', next: '之后多半',
}
export const HEAT_CELL_LABELS = {
  grid: '谁带谁总表', empty: '—', corner: '带头 ↓ 跟着 →', value: '更强的比平时多', reason: '说明', none: '没有数据', legend: { low: '比平时弱', high: '比平时强' },
  sortRows: (c: string) => `按 ${c} 排`, sortColumns: (r: string) => `按 ${r} 排`, cell: (r: string, c: string, x: string, why: string | undefined) => `${r} 带 ${c}：${x} ${why ?? ''}`,
}
export const VIEW_LABELS = { group: '图的操作', table: '看表格', exportCsv: '导出', fullscreen: '全屏' }
