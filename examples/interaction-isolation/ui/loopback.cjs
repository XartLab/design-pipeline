"use strict";
// Backstop for built-in reference adapters that have no standalone disable switch.
// Only loaded in the local test service process. This is not an OS network sandbox.
const net = require("node:net");
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const target = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof target === "object" ? target.host : args[1];
  if (host && typeof host !== "function" && !["127.0.0.1", "::1", "localhost"].includes(host)) {
    throw Error("non-loopback service connection denied");
  }
  return connect.apply(this, args);
};
