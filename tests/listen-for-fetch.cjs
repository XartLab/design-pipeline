"use strict";

// Windows can allocate port 6566 for listen(0). Fetch rejects it before any HTTP reaches the
// fixture. Bind in the IANA dynamic/private range instead, without a check-then-bind race.
module.exports = async function listenForFetch(bind) {
  if (process.platform !== "win32") return bind(0);
  const first = 49152, count = 65536 - first;
  for (let i = 0; i < count; i++) {
    try {
      return await bind(first + (process.pid + i) % count);
    } catch (error) {
      if (error.code !== "EADDRINUSE" && error.code !== "EACCES") throw error;
    }
  }
  throw new Error("No free loopback port for HTTP fixture");
};
