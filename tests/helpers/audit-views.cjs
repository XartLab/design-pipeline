"use strict";

// The view records a hand-built audit row needs: a page with nothing to open, as the capture
// records it (`restingViews`) and as the summary reports it (`settledViews`).
const { VIEW_CODES, summarizeViews, viewOptions } = require("../../skill/scripts/interaction/views.cjs");

const checks = () => Object.fromEntries(VIEW_CODES.map((code) => [code, { declared: true, checked: 1, failedCount: 0, indeterminateCount: 0, failed: [], indeterminate: [] }]));
const restingViews = () => ({ opened: [], unreached: [], unmatched: [], tablists: 0, stops: [{ view: null, stop: 1, of: 1, result: { checks: checks() } }] });
const settledViews = () => summarizeViews("resting", "1280x800", checks(), restingViews(), viewOptions({})).coverage;

module.exports = { restingViews, settledViews };
