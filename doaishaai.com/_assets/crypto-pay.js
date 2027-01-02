/* Self-contained watch-only crypto checkout widget (USDT BEP-20 + BTC).
 * Zero external dependencies, Shadow DOM isolated, zero network calls on load.
 */
(function () {
  'use strict';

  if (window.V5CryptoPay && window.V5CryptoPay.__initialized) return;

  var TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
  var BSC_CHAIN_PARAMS = {
    chainId: '0x38',
    chainName: 'BNB Smart Chain',
    nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
    rpcUrls: ['https://bsc-rpc.publicnode.com', 'https://bsc.publicnode.com'],
    blockExplorerUrls: ['https://bscscan.com']
  };

  /* --------------------------------------------------------------------------
   * Pure-JS ISO-18004 QR Code Generator (Byte mode, ECC Level M, Versions 1-6)
   * -------------------------------------------------------------------------- */
  var QR = (function () {
    var EXP = new Array(512);
    var LOG = new Array(256);
    (function initGF() {
      var x = 1;
      for (var i = 0; i < 255; i++) {
        EXP[i] = x;
        LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11d;
      }
      for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
    })();

    function gfMul(a, b) {
      return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
    }

    function rsGenPoly(ecLen) {
      var poly = [1];
      for (var i = 0; i < ecLen; i++) {
        var next = new Array(poly.length + 1).fill(0);
        for (var j = 0; j < poly.length; j++) {
          next[j] ^= poly[j];
          next[j + 1] ^= gfMul(poly[j], EXP[i]);
        }
        poly = next;
      }
      return poly;
    }

    function rsCompute(data, ecLen) {
      var gen = rsGenPoly(ecLen);
      var res = new Array(ecLen).fill(0);
      for (var i = 0; i < data.length; i++) {
        var factor = data[i] ^ res.shift();
        res.push(0);
        for (var j = 0; j < ecLen; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
      return res;
    }

    // Version specs for ECC Level M: [totalCodewords, ecPerBlock, blocksG1, dataPerBlockG1, blocksG2, dataPerBlockG2, alignCenters]
    var SPECS = {
      1: { size: 21, dataCw: 16, ecPerBlock: 10, b1: 1, d1: 16, b2: 0, d2: 0, align: [] },
      2: { size: 25, dataCw: 28, ecPerBlock: 16, b1: 1, d1: 28, b2: 0, d2: 0, align: [6, 18] },
      3: { size: 29, dataCw: 44, ecPerBlock: 26, b1: 1, d1: 44, b2: 0, d2: 0, align: [6, 22] },
      4: { size: 33, dataCw: 64, ecPerBlock: 18, b1: 2, d1: 32, b2: 0, d2: 0, align: [6, 26] },
      5: { size: 37, dataCw: 86, ecPerBlock: 24, b1: 2, d1: 43, b2: 0, d2: 0, align: [6, 30] },
      6: { size: 41, dataCw: 108, ecPerBlock: 16, b1: 4, d1: 27, b2: 0, d2: 0, align: [6, 34] }
    };

    function utf8Bytes(str) {
      var out = [];
      for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
        else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
      return out;
    }

    function encodeBytes(text) {
      var bytes = utf8Bytes(text);
      var ver = 0;
      for (var v = 1; v <= 6; v++) {
        // 4-bit mode + 8-bit length + bytes + up to 4-bit terminator
        var needBits = 4 + 8 + bytes.length * 8;
        if (needBits <= SPECS[v].dataCw * 8) {
          ver = v;
          break;
        }
      }
      if (!ver) ver = 6;
      var sp = SPECS[ver];
      var maxBytes = sp.dataCw - 2;
      if (bytes.length > maxBytes) bytes = bytes.slice(0, maxBytes);

      var bits = [];
      function pushBits(val, len) {
        for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
      }
      pushBits(0b0100, 4); // byte mode
      pushBits(bytes.length, 8);
      for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
      var totalDataBits = sp.dataCw * 8;
      var term = Math.min(4, totalDataBits - bits.length);
      for (var t = 0; t < term; t++) bits.push(0);
      while (bits.length % 8 !== 0) bits.push(0);

      var dataCw = [];
      for (var p = 0; p < bits.length; p += 8) {
        var b = 0;
        for (var k = 0; k < 8; k++) b = (b << 1) | bits[p + k];
        dataCw.push(b);
      }
      var pad = [0xec, 0x11];
      var pi = 0;
      while (dataCw.length < sp.dataCw) {
        dataCw.push(pad[pi & 1]);
        pi++;
      }

      var dataBlocks = [];
      var ecBlocks = [];
      var off = 0;
      for (var bIdx = 0; bIdx < sp.b1; bIdx++) {
        var blk = dataCw.slice(off, off + sp.d1);
        off += sp.d1;
        dataBlocks.push(blk);
        ecBlocks.push(rsCompute(blk, sp.ecPerBlock));
      }

      var interleaved = [];
      var maxData = sp.d1;
      for (var c = 0; c < maxData; c++) {
        for (var r = 0; r < dataBlocks.length; r++) {
          if (c < dataBlocks[r].length) interleaved.push(dataBlocks[r][c]);
        }
      }
      for (var ec = 0; ec < sp.ecPerBlock; ec++) {
        for (var r2 = 0; r2 < ecBlocks.length; r2++) {
          interleaved.push(ecBlocks[r2][ec]);
        }
      }

      var size = sp.size;
      var mod = [];
      var isFunc = [];
      for (var y = 0; y < size; y++) {
        mod.push(new Array(size).fill(false));
        isFunc.push(new Array(size).fill(false));
      }

      function setFunc(x, y, val) {
        if (x < 0 || y < 0 || x >= size || y >= size) return;
        mod[y][x] = Boolean(val);
        isFunc[y][x] = true;
      }

      function drawFinder(ox, oy) {
        for (var dy = -1; dy <= 7; dy++) {
          for (var dx = -1; dx <= 7; dx++) {
            var inOuter = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
            var dark = false;
            if (inOuter) {
              if (dx === 0 || dx === 6 || dy === 0 || dy === 6) dark = true;
              else if (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) dark = true;
            }
            setFunc(ox + dx, oy + dy, dark);
          }
        }
      }

      drawFinder(0, 0);
      drawFinder(size - 7, 0);
      drawFinder(0, size - 7);

      // Timing patterns
      for (var ti = 8; ti < size - 8; ti++) {
        setFunc(ti, 6, ti % 2 === 0);
        setFunc(6, ti, ti % 2 === 0);
      }

      // Alignment patterns
      if (sp.align.length >= 2) {
        for (var ay = 0; ay < sp.align.length; ay++) {
          for (var ax = 0; ax < sp.align.length; ax++) {
            var cx = sp.align[ax];
            var cy = sp.align[ay];
            if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
            for (var dy2 = -2; dy2 <= 2; dy2++) {
              for (var dx2 = -2; dx2 <= 2; dx2++) {
                var d = Math.max(Math.abs(dx2), Math.abs(dy2));
                setFunc(cx + dx2, cy + dy2, d === 0 || d === 2);
              }
            }
          }
        }
      }

      // Reserve format info & dark module
      for (var f = 0; f < 9; f++) {
        if (!isFunc[8][f]) setFunc(f, 8, false);
        if (!isFunc[f][8]) setFunc(8, f, false);
      }
      for (var f2 = 0; f2 < 8; f2++) {
        setFunc(size - 1 - f2, 8, false);
        setFunc(8, size - 1 - f2, false);
      }
      setFunc(8, size - 8, true);

      // Zig-zag data placement
      var allBits = [];
      for (var ci = 0; ci < interleaved.length; ci++) {
        for (var bi = 7; bi >= 0; bi--) allBits.push((interleaved[ci] >> bi) & 1);
      }
      var bitIdx = 0;
      var upward = true;
      for (var col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (var rowStep = 0; rowStep < size; rowStep++) {
          var row = upward ? size - 1 - rowStep : rowStep;
          for (var side = 0; side < 2; side++) {
            var x = col - side;
            if (isFunc[row][x]) continue;
            var bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
            // Mask pattern 0: (row + x) % 2 === 0
            if ((row + x) % 2 === 0) bit ^= 1;
            mod[row][x] = Boolean(bit);
          }
        }
        upward = !upward;
      }

      // Format info for ECC Level M (00) and mask 0 (000) -> BCH + XOR 0x5412 = 0x5412
      var fmtBits = computeFormatBits(0, 0);
      for (var i2 = 0; i2 <= 5; i2++) setFunc(8, i2, (fmtBits >> i2) & 1);
      setFunc(8, 7, (fmtBits >> 6) & 1);
      setFunc(8, 8, (fmtBits >> 7) & 1);
      setFunc(7, 8, (fmtBits >> 8) & 1);
      for (var i3 = 9; i3 < 15; i3++) setFunc(14 - i3, 8, (fmtBits >> i3) & 1);

      for (var j2 = 0; j2 < 8; j2++) setFunc(size - 1 - j2, 8, (fmtBits >> j2) & 1);
      for (var j3 = 8; j3 < 15; j3++) setFunc(8, size - 15 + j3, (fmtBits >> j3) & 1);

      return { size: size, modules: mod };
    }

    function computeFormatBits(eclM, mask) {
      // ECC M indicator = 00
      var data = (eclM << 3) | mask;
      var rem = data << 10;
      for (var i = 4; i >= 0; i--) {
        if ((rem >> (i + 10)) & 1) rem ^= 0x537 << i;
      }
      return ((data << 10) | rem) ^ 0x5412;
    }

    function toSvg(text, px) {
      var qr = encodeBytes(text);
      var quiet = 4;
      var total = qr.size + quiet * 2;
      var parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" width="' + px + '" height="' + px + '" role="img" aria-label="Payment QR Code" shape-rendering="crispEdges">',
        '<rect width="' + total + '" height="' + total + '" fill="#ffffff"/>'
      ];
      for (var y = 0; y < qr.size; y++) {
        for (var x = 0; x < qr.size; x++) {
          if (qr.modules[y][x]) {
            parts.push('<rect x="' + (x + quiet) + '" y="' + (y + quiet) + '" width="1" height="1" fill="#0f172a"/>');
          }
        }
      }
      parts.push('</svg>');
      return parts.join('');
    }

    return { encodeBytes: encodeBytes, toSvg: toSvg };
  })();

  /* --------------------------------------------------------------------------
   * Helpers: amounts, calldata, RPC, mempool, storage
   * -------------------------------------------------------------------------- */
  function safeStorageGet(store, k) {
    try { return store.getItem(k); } catch (_) { return null; }
  }
  function safeStorageSet(store, k, v) {
    try { store.setItem(k, v); } catch (_) {}
  }

  function encodeErc20Transfer(toAddress, weiBigInt) {
    var cleanAddr = String(toAddress || '').replace(/^0x/i, '').toLowerCase();
    var addrPad = cleanAddr.padStart(64, '0');
    var amtHex = BigInt(weiBigInt).toString(16).padStart(64, '0');
    return '0xa9059cbb' + addrPad + amtHex;
  }

  function usdCentsToWei(usdCents) {
    // 1 cent = 10^16 wei (18 decimals)
    return BigInt(usdCents) * (10n ** 16n);
  }

  function padTopicAddress(addr) {
    return '0x' + String(addr || '').replace(/^0x/i, '').toLowerCase().padStart(64, '0');
  }

  function getOrCreateQuoteTail(hostKey, planId) {
    var key = 'v5cp_tail_' + hostKey + '_' + planId;
    var existing = safeStorageGet(window.sessionStorage, key);
    if (existing && /^\d+$/.test(existing)) {
      var n = parseInt(existing, 10);
      if (n >= 1 && n <= 99) return n;
    }
    var arr = new Uint8Array(1);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
    else arr[0] = Math.floor(Math.random() * 255);
    var tail = (arr[0] % 99) + 1;
    safeStorageSet(window.sessionStorage, key, String(tail));
    return tail;
  }

  function formatUsdtFromCents(totalCents) {
    var whole = Math.floor(totalCents / 100);
    var frac = String(totalCents % 100).padStart(2, '0');
    return whole + '.' + frac;
  }

  function formatBtcFromSats(sats) {
    return (Number(sats) / 1e8).toFixed(8);
  }

  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var orig = btn.getAttribute('data-orig-label') || btn.textContent;
      btn.setAttribute('data-orig-label', orig);
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = orig; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      cb();
    } catch (_) {}
  }

  async function bscRpcCall(urls, method, params) {
    var lastErr = null;
    for (var i = 0; i < urls.length; i++) {
      try {
        var resp = await fetch(urls[i], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: i + 1, method: method, params: params })
        });
        if (!resp.ok) throw new Error('RPC HTTP ' + resp.status);
        var data = await resp.json();
        if (data.error) throw new Error(data.error.message || 'RPC error');
        return data.result;
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('All BSC RPC endpoints failed');
  }

  /* --------------------------------------------------------------------------
   * UI & State (Shadow DOM Isolated)
   * -------------------------------------------------------------------------- */
  var state = {
    config: null,
    open: false,
    asset: 'usdt_bep20',
    planId: '',
    btcUsdRate: null,
    statusMsg: '',
    statusKind: 'info',
    verifiedReceipt: null,
    txHash: '',
    busy: false
  };

  var hostEl = null;
  var shadow = null;
  var ui = {};

  var STYLES = [
    ':host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; }',
    '.cp-trigger { position: fixed; right: 18px; bottom: 18px; z-index: 99990; display: inline-flex; align-items: center; gap: 8px; padding: 10px 15px; border-radius: 999px; border: 1px solid rgba(15,23,42,0.14); background: #0f172a; color: #f8fafc; font-size: 13px; font-weight: 600; cursor: pointer; box-shadow: 0 10px 26px rgba(15,23,42,0.28); transition: transform .15s ease, background .15s ease; max-width: calc(100vw - 36px); }',
    '.cp-trigger:hover { transform: translateY(-1px); background: #1e293b; }',
    '.cp-trigger.active { background: #047857; border-color: #065f46; }',
    '.cp-dot { width: 8px; height: 8px; border-radius: 50%; background: #10b981; flex: 0 0 auto; }',
    '.cp-backdrop { position: fixed; inset: 0; z-index: 99995; background: rgba(15,23,42,0.58); backdrop-filter: blur(4px); display: none; align-items: center; justify-content: center; padding: 16px; box-sizing: border-box; }',
    '.cp-backdrop.open { display: flex; }',
    '.cp-modal { width: 100%; max-width: 520px; max-height: 92vh; overflow-y: auto; background: #ffffff; color: #0f172a; border-radius: 16px; box-shadow: 0 24px 60px rgba(15,23,42,0.34); border: 1px solid #e2e8f0; box-sizing: border-box; }',
    '.cp-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #e2e8f0; gap: 12px; }',
    '.cp-title { margin: 0; font-size: 17px; font-weight: 700; color: #0f172a; }',
    '.cp-sub { margin: 2px 0 0; font-size: 12px; color: #64748b; }',
    '.cp-close { width: 32px; height: 32px; border-radius: 8px; border: 1px solid #e2e8f0; background: #f8fafc; color: #334155; font-size: 18px; line-height: 1; cursor: pointer; flex: 0 0 auto; }',
    '.cp-body { padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 14px; }',
    '.cp-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #64748b; margin-bottom: 6px; }',
    '.cp-plans { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }',
    '.cp-plan { text-align: left; padding: 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; cursor: pointer; font-family: inherit; transition: border-color .15s, background .15s; }',
    '.cp-plan.selected { border-color: #0f172a; background: #eff6ff; box-shadow: 0 0 0 1px #0f172a; }',
    '.cp-plan-name { font-size: 13px; font-weight: 700; }',
    '.cp-plan-price { font-size: 16px; font-weight: 800; margin-top: 2px; }',
    '.cp-plan-period { font-size: 11px; color: #64748b; }',
    '.cp-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }',
    '.cp-tab { padding: 9px 10px; border-radius: 10px; border: 1px solid #cbd5e1; background: #fff; color: #334155; font-size: 13px; font-weight: 600; cursor: pointer; }',
    '.cp-tab.selected { background: #0f172a; border-color: #0f172a; color: #fff; }',
    '.cp-warn { padding: 8px 11px; border-radius: 8px; background: #fef3c7; border: 1px solid #fcd34d; color: #92400e; font-size: 12px; font-weight: 600; line-height: 1.4; }',
    '.cp-paybox { display: grid; grid-template-columns: 156px 1fr; gap: 14px; align-items: center; padding: 14px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; }',
    '.cp-qr { width: 156px; height: 156px; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; display: flex; align-items: center; justify-content: center; overflow: hidden; }',
    '.cp-qr svg { width: 100%; height: 100%; display: block; }',
    '.cp-kv { display: flex; flex-direction: column; gap: 8px; min-width: 0; }',
    '.cp-amt { font-size: 19px; font-weight: 800; color: #0f172a; word-break: break-all; }',
    '.cp-addr { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #334155; background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 8px; word-break: break-all; line-height: 1.35; }',
    '.cp-actions { display: flex; flex-wrap: wrap; gap: 6px; }',
    '.cp-btn { padding: 7px 11px; border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; color: #0f172a; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; }',
    '.cp-btn:hover { background: #f1f5f9; }',
    '.cp-btn.primary { background: #0f172a; border-color: #0f172a; color: #fff; }',
    '.cp-btn.primary:hover { background: #1e293b; }',
    '.cp-btn.web3 { background: #f59e0b; border-color: #d97706; color: #0f172a; width: 100%; padding: 9px 12px; font-size: 13px; }',
    '.cp-btn.web3:hover { background: #eab308; }',
    '.cp-verify { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px solid #e2e8f0; }',
    '.cp-input-row { display: flex; gap: 8px; }',
    '.cp-input { flex: 1; min-width: 0; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #0f172a; background: #fff; }',
    '.cp-status { padding: 9px 11px; border-radius: 8px; font-size: 12px; line-height: 1.45; word-break: break-word; }',
    '.cp-status.info { background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; }',
    '.cp-status.ok { background: #d1fae5; border: 1px solid #6ee7b7; color: #065f46; }',
    '.cp-status.err { background: #fee2e2; border: 1px solid #fca5a5; color: #991b1b; }',
    '.cp-status a { color: inherit; font-weight: 700; text-decoration: underline; }',
    '.cp-foot { font-size: 11px; color: #64748b; text-align: center; line-height: 1.4; }',
    '@media (max-width: 520px) { .cp-paybox { grid-template-columns: 1fr; justify-items: center; } .cp-kv { width: 100%; } .cp-input-row { flex-direction: column; } .cp-trigger { right: 12px; bottom: 12px; padding: 9px 13px; font-size: 12px; } }'
  ].join('\n');

  function getStoredReceipt() {
    var key = 'v5cp_receipt_' + (window.location.hostname || 'local');
    var raw = safeStorageGet(window.localStorage, key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (_) { return null; }
  }

  function saveReceipt(rec) {
    var key = 'v5cp_receipt_' + (window.location.hostname || 'local');
    state.verifiedReceipt = rec;
    safeStorageSet(window.localStorage, key, JSON.stringify(rec));
    updateTrigger();
  }

  function updateTrigger() {
    if (!ui.trigger) return;
    if (state.verifiedReceipt) {
      ui.trigger.classList.add('active');
      ui.triggerLabel.textContent = 'Pro Active';
    } else {
      ui.trigger.classList.remove('active');
      ui.triggerLabel.textContent = 'Pro · USDT / BTC';
    }
  }

  function currentPlan() {
    var plans = (state.config && state.config.plans) || [];
    for (var i = 0; i < plans.length; i++) {
      if (plans[i].id === state.planId) return plans[i];
    }
    return plans[0] || { id: 'pro', name: 'Pro', usd: 49, period: '30 days', desc: '' };
  }

  function currentQuote() {
    var plan = currentPlan();
    var hostKey = (state.config && state.config.display_host) || window.location.hostname || 'site';
    var tail = getOrCreateQuoteTail(hostKey, plan.id);
    if (state.asset === 'usdt_bep20') {
      var totalCents = Math.round(Number(plan.usd) * 100) + tail;
      return {
        symbol: 'USDT',
        amountStr: formatUsdtFromCents(totalCents),
        displayStr: formatUsdtFromCents(totalCents) + ' USDT',
        wei: usdCentsToWei(totalCents),
        cents: totalCents,
        tail: tail
      };
    }
    var rate = state.btcUsdRate || (state.config && state.config.wallets && state.config.wallets.btc && state.config.wallets.btc.fallback_usd_rate) || 95000;
    var baseSats = Math.round((Number(plan.usd) / Number(rate)) * 1e8);
    var totalSats = baseSats + tail;
    var btcStr = formatBtcFromSats(totalSats);
    return {
      symbol: 'BTC',
      amountStr: btcStr,
      displayStr: btcStr + ' BTC',
      sats: totalSats,
      rate: rate,
      tail: tail
    };
  }

  function setStatus(kind, msg, linkHref, linkText) {
    state.statusKind = kind;
    state.statusMsg = msg;
    if (!ui.status) return;
    ui.status.style.display = msg ? 'block' : 'none';
    ui.status.className = 'cp-status ' + kind;
    ui.status.textContent = msg;
    if (linkHref && linkText) {
      ui.status.appendChild(document.createTextNode(' '));
      var a = document.createElement('a');
      a.href = linkHref;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = linkText;
      ui.status.appendChild(a);
    }
  }

  async function ensureBtcRate() {
    if (state.btcUsdRate) return state.btcUsdRate;
    var api = (state.config && state.config.wallets && state.config.wallets.btc && state.config.wallets.btc.api_url) || 'https://mempool.space/api';
    try {
      var r = await fetch(api + '/v1/prices');
      if (r.ok) {
        var j = await r.json();
        if (j && Number(j.USD) > 0) {
          state.btcUsdRate = Number(j.USD);
          return state.btcUsdRate;
        }
      }
    } catch (_) {}
    state.btcUsdRate = (state.config && state.config.wallets && state.config.wallets.btc && state.config.wallets.btc.fallback_usd_rate) || 95000;
    return state.btcUsdRate;
  }

  function renderModal() {
    if (!state.config || !ui.body) return;
    var wUsdt = state.config.wallets.usdt_bep20;
    var wBtc = state.config.wallets.btc;
    var plans = state.config.plans || [];
    var plan = currentPlan();
    var quote = currentQuote();

    ui.title.textContent = 'Direct Crypto Checkout';
    ui.sub.textContent = (state.config.brand || document.title) + ' · Watch-only on-chain verification';

    // Plan cards
    ui.plans.innerHTML = '';
    plans.forEach(function (p) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cp-plan' + (p.id === plan.id ? ' selected' : '');
      btn.innerHTML =
        '<div class="cp-plan-name"></div>' +
        '<div class="cp-plan-price"></div>' +
        '<div class="cp-plan-period"></div>';
      btn.querySelector('.cp-plan-name').textContent = p.name;
      btn.querySelector('.cp-plan-price').textContent = '$' + p.usd;
      btn.querySelector('.cp-plan-period').textContent = p.period;
      btn.addEventListener('click', function () {
        state.planId = p.id;
        setStatus('', '');
        renderModal();
      });
      ui.plans.appendChild(btn);
    });

    // Tabs
    ui.tabUsdt.className = 'cp-tab' + (state.asset === 'usdt_bep20' ? ' selected' : '');
    ui.tabBtc.className = 'cp-tab' + (state.asset === 'btc' ? ' selected' : '');

    if (state.asset === 'usdt_bep20') {
      ui.warn.textContent = 'Send ONLY USDT on BNB Smart Chain (BEP-20). Do not send ERC-20 or TRC-20. Include exact decimals to match your order.';
      ui.amt.textContent = quote.displayStr;
      ui.addr.textContent = wUsdt.address;
      ui.qr.innerHTML = QR.toSvg(wUsdt.address, 148);
      ui.web3Btn.style.display = 'inline-flex';
      ui.walletLink.style.display = 'none';
      ui.txInput.placeholder = 'Paste BSC tx hash (0x...)';
    } else {
      ui.warn.textContent = 'Send exact BTC on Bitcoin Mainnet (Native SegWit bc1q). Live estimate @ $' + Math.round(quote.rate).toLocaleString('en-US') + '/BTC.';
      ui.amt.textContent = quote.displayStr;
      ui.addr.textContent = wBtc.address;
      var bip21 = 'bitcoin:' + wBtc.address + '?amount=' + quote.amountStr;
      ui.qr.innerHTML = QR.toSvg(bip21, 148);
      ui.web3Btn.style.display = 'none';
      ui.walletLink.style.display = 'inline-flex';
      ui.walletLink.href = bip21;
      ui.txInput.placeholder = 'Paste Bitcoin txid (64 hex chars)';
    }

    if (state.verifiedReceipt) {
      ui.downloadBtn.style.display = 'inline-flex';
      if (!state.statusMsg) {
        setStatus('ok', 'Verified receipt active for ' + state.verifiedReceipt.plan_name + ' (' + state.verifiedReceipt.amount + ' ' + state.verifiedReceipt.symbol + ').');
      }
    } else {
      ui.downloadBtn.style.display = 'none';
    }
  }

  async function handleWeb3Pay() {
    if (!state.config || state.asset !== 'usdt_bep20') return;
    if (!window.ethereum || typeof window.ethereum.request !== 'function') {
      setStatus('err', 'No Web3 wallet detected (MetaMask / Trust / Rabby). Scan the QR code or copy the address and exact amount.');
      return;
    }
    var w = state.config.wallets.usdt_bep20;
    var quote = currentQuote();
    try {
      setStatus('info', 'Requesting wallet connection...');
      var accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      var from = accounts && accounts[0];
      if (!from) throw new Error('No wallet account selected');
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: w.chain_id }]
        });
      } catch (switchErr) {
        if (switchErr && switchErr.code === 4902) {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [BSC_CHAIN_PARAMS]
          });
        } else {
          throw switchErr;
        }
      }
      var calldata = encodeErc20Transfer(w.address, quote.wei);
      setStatus('info', 'Confirm ' + quote.displayStr + ' transfer in your wallet...');
      var txHash = await window.ethereum.request({
        method: 'eth_sendTransaction',
        params: [{ from: from, to: w.contract, data: calldata, value: '0x0' }]
      });
      state.txHash = txHash;
      ui.txInput.value = txHash;
      setStatus('info', 'Transaction broadcast! Click Verify On-Chain once mined.', w.explorer_tx + txHash, 'View on BscScan');
    } catch (err) {
      setStatus('err', 'Wallet error: ' + String(err && err.message ? err.message : err).slice(0, 140));
    }
  }

  async function handleVerifyTx() {
    if (!state.config || state.busy) return;
    var tx = String(ui.txInput.value || '').trim();
    if (!tx) {
      setStatus('err', 'Enter a transaction hash first, or use Auto-Detect Incoming Payment.');
      return;
    }
    var plan = currentPlan();
    var quote = currentQuote();
    state.busy = true;
    try {
      if (state.asset === 'usdt_bep20') {
        if (!/^0x[0-9a-fA-F]{64}$/.test(tx)) {
          setStatus('err', 'Invalid BSC transaction hash (expected 0x + 64 hex chars).');
          return;
        }
        var w = state.config.wallets.usdt_bep20;
        setStatus('info', 'Checking BSC receipt on-chain...');
        var receipt = await bscRpcCall(w.rpc_urls, 'eth_getTransactionReceipt', [tx]);
        if (!receipt) {
          setStatus('info', 'Transaction not mined yet. Wait a few seconds and retry.', w.explorer_tx + tx, 'BscScan');
          return;
        }
        if (String(receipt.status).toLowerCase() !== '0x1') {
          setStatus('err', 'Transaction failed on-chain (status != 0x1).', w.explorer_tx + tx, 'BscScan');
          return;
        }
        var logs = Array.isArray(receipt.logs) ? receipt.logs : [];
        var wantContract = w.contract.toLowerCase();
        var wantAddr = w.address.toLowerCase().replace(/^0x/, '');
        var matchedWei = 0n;
        for (var i = 0; i < logs.length; i++) {
          var lg = logs[i];
          if (!lg || String(lg.address || '').toLowerCase() !== wantContract) continue;
          var topics = lg.topics || [];
          if (String(topics[0] || '').toLowerCase() !== TRANSFER_TOPIC) continue;
          if (!String(topics[2] || '').toLowerCase().endsWith(wantAddr)) continue;
          matchedWei += BigInt(lg.data || '0x0');
        }
        if (matchedWei < quote.wei) {
          setStatus('err', 'No matching BEP-20 USDT transfer >= ' + quote.displayStr + ' found to this wallet.', w.explorer_tx + tx, 'BscScan');
          return;
        }
        var headHex = await bscRpcCall(w.rpc_urls, 'eth_blockNumber', []);
        var confs = Math.max(1, parseInt(headHex, 16) - parseInt(receipt.blockNumber, 16) + 1);
        var need = Number(w.confirmations || 30);
        if (confs >= need) {
          saveReceipt({
            host: state.config.display_host,
            brand: state.config.brand,
            plan_id: plan.id,
            plan_name: plan.name,
            usd: plan.usd,
            symbol: 'USDT',
            network: w.network,
            to: w.address,
            amount: quote.amountStr,
            tx_hash: tx,
            confirmations: confs,
            verified_at: new Date().toISOString()
          });
          ui.downloadBtn.style.display = 'inline-flex';
          setStatus('ok', 'Payment verified! ' + confs + '/' + need + ' confirmations. Pro unlocked locally.', w.explorer_tx + tx, 'BscScan');
        } else {
          setStatus('info', 'Transfer detected! Confirming: ' + confs + '/' + need + ' blocks. Check again shortly.', w.explorer_tx + tx, 'BscScan');
        }
      } else {
        if (!/^[0-9a-fA-F]{64}$/.test(tx)) {
          setStatus('err', 'Invalid Bitcoin txid (expected 64 hex chars).');
          return;
        }
        var wb = state.config.wallets.btc;
        setStatus('info', 'Checking Bitcoin mempool & confirmations...');
        var resp = await fetch(wb.api_url + '/tx/' + tx);
        if (!resp.ok) {
          setStatus('err', 'Transaction not found on mempool.space yet.');
          return;
        }
        var data = await resp.json();
        var vouts = Array.isArray(data.vout) ? data.vout : [];
        var gotSats = 0;
        for (var v = 0; v < vouts.length; v++) {
          if (vouts[v].scriptpubkey_address === wb.address) gotSats += Number(vouts[v].value || 0);
        }
        if (gotSats < quote.sats) {
          setStatus('err', 'Output to receiving address is ' + formatBtcFromSats(gotSats) + ' BTC (< ' + quote.displayStr + ').', wb.explorer_tx + tx, 'Mempool');
          return;
        }
        var confirmed = Boolean(data.status && data.status.confirmed);
        if (confirmed) {
          saveReceipt({
            host: state.config.display_host,
            brand: state.config.brand,
            plan_id: plan.id,
            plan_name: plan.name,
            usd: plan.usd,
            symbol: 'BTC',
            network: wb.network,
            to: wb.address,
            amount: quote.amountStr,
            tx_hash: tx,
            confirmed: true,
            verified_at: new Date().toISOString()
          });
          ui.downloadBtn.style.display = 'inline-flex';
          setStatus('ok', 'BTC payment confirmed on-chain! Pro unlocked locally.', wb.explorer_tx + tx, 'Mempool');
        } else {
          setStatus('info', 'BTC payment seen in mempool (0 confirmations). Wait for block confirmation.', wb.explorer_tx + tx, 'Mempool');
        }
      }
    } catch (err) {
      setStatus('err', 'Verification failed: ' + String(err && err.message ? err.message : err).slice(0, 140));
    } finally {
      state.busy = false;
    }
  }

  async function handleAutoDetect() {
    if (!state.config || state.busy) return;
    var quote = currentQuote();
    state.busy = true;
    try {
      if (state.asset === 'usdt_bep20') {
        var w = state.config.wallets.usdt_bep20;
        setStatus('info', 'Scanning recent 150 BSC blocks for ' + quote.displayStr + '...');
        var headHex = await bscRpcCall(w.rpc_urls, 'eth_blockNumber', []);
        var head = parseInt(headHex, 16);
        var fromHex = '0x' + Math.max(0, head - 150).toString(16);
        var logs = await bscRpcCall(w.rpc_urls, 'eth_getLogs', [{
          address: w.contract,
          fromBlock: fromHex,
          toBlock: headHex,
          topics: [TRANSFER_TOPIC, null, padTopicAddress(w.address)]
        }]);
        var match = null;
        if (Array.isArray(logs)) {
          for (var i = logs.length - 1; i >= 0; i--) {
            if (BigInt(logs[i].data || '0x0') === quote.wei) {
              match = logs[i];
              break;
            }
          }
        }
        if (match && match.transactionHash) {
          ui.txInput.value = match.transactionHash;
          state.busy = false;
          await handleVerifyTx();
          return;
        }
        setStatus('info', 'No matching ' + quote.displayStr + ' transfer in the last 150 BSC blocks. Send first or paste tx hash.');
      } else {
        var wb = state.config.wallets.btc;
        setStatus('info', 'Scanning recent Bitcoin transactions for ' + quote.displayStr + '...');
        var r = await fetch(wb.api_url + '/address/' + wb.address + '/txs');
        if (!r.ok) throw new Error('Mempool API HTTP ' + r.status);
        var txs = await r.json();
        var foundTx = '';
        if (Array.isArray(txs)) {
          for (var t = 0; t < txs.length && !foundTx; t++) {
            var vo = txs[t].vout || [];
            for (var k = 0; k < vo.length; k++) {
              if (vo[k].scriptpubkey_address === wb.address && Number(vo[k].value) === quote.sats) {
                foundTx = txs[t].txid;
                break;
              }
            }
          }
        }
        if (foundTx) {
          ui.txInput.value = foundTx;
          state.busy = false;
          await handleVerifyTx();
          return;
        }
        setStatus('info', 'No incoming ' + quote.displayStr + ' output detected yet. Paste your txid or retry shortly.');
      }
    } catch (err) {
      setStatus('err', 'Scan error: ' + String(err && err.message ? err.message : err).slice(0, 140));
    } finally {
      state.busy = false;
    }
  }

  function downloadReceipt() {
    if (!state.verifiedReceipt) return;
    var blob = new Blob([JSON.stringify(state.verifiedReceipt, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = (state.config.display_host || 'site') + '-receipt.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  async function loadConfig() {
    if (state.config) return state.config;
    var resp = await fetch('./_assets/pay-config.json');
    if (!resp.ok) throw new Error('Could not load pay-config.json');
    state.config = await resp.json();
    if (!state.planId && state.config.plans && state.config.plans.length) {
      state.planId = state.config.plans.length > 1 ? state.config.plans[1].id : state.config.plans[0].id;
    }
    return state.config;
  }

  function buildUi() {
    if (hostEl) return;
    hostEl = document.createElement('div');
    hostEl.id = 'v5-crypto-pay-root';
    shadow = hostEl.attachShadow({ mode: 'open' });

    var style = document.createElement('style');
    style.textContent = STYLES;
    shadow.appendChild(style);

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cp-trigger';
    trigger.setAttribute('data-cp-trigger', '1');
    var dot = document.createElement('span');
    dot.className = 'cp-dot';
    var lbl = document.createElement('span');
    lbl.textContent = 'Pro · USDT / BTC';
    trigger.appendChild(dot);
    trigger.appendChild(lbl);
    trigger.addEventListener('click', function () { openModal(); });

    var backdrop = document.createElement('div');
    backdrop.className = 'cp-backdrop';
    backdrop.innerHTML =
      '<div class="cp-modal" role="dialog" aria-modal="true" aria-label="Direct Crypto Checkout">' +
        '<div class="cp-head">' +
          '<div><h3 class="cp-title">Direct Crypto Checkout</h3><p class="cp-sub"></p></div>' +
          '<button type="button" class="cp-close" aria-label="Close">×</button>' +
        '</div>' +
        '<div class="cp-body">' +
          '<div><div class="cp-label">Select Plan</div><div class="cp-plans"></div></div>' +
          '<div><div class="cp-label">Payment Network</div><div class="cp-tabs">' +
            '<button type="button" class="cp-tab" data-asset="usdt_bep20">USDT (BEP-20)</button>' +
            '<button type="button" class="cp-tab" data-asset="btc">Bitcoin (BTC)</button>' +
          '</div></div>' +
          '<div class="cp-warn"></div>' +
          '<div class="cp-paybox">' +
            '<div class="cp-qr"></div>' +
            '<div class="cp-kv">' +
              '<div><div class="cp-label" style="margin-bottom:2px;">Exact Amount Due</div><div class="cp-amt"></div></div>' +
              '<div><div class="cp-label" style="margin-bottom:2px;">Receiving Wallet</div><div class="cp-addr"></div></div>' +
              '<div class="cp-actions">' +
                '<button type="button" class="cp-btn" data-copy="addr">Copy Address</button>' +
                '<button type="button" class="cp-btn" data-copy="amt">Copy Amount</button>' +
                '<a class="cp-btn primary" data-wallet-link="1" style="display:none;">Open BTC Wallet</a>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="cp-btn web3" data-web3="1">Pay with MetaMask / Web3 Wallet (BSC)</button>' +
          '<div class="cp-verify">' +
            '<div class="cp-label" style="margin-bottom:0;">Verify Payment On-Chain</div>' +
            '<div class="cp-input-row">' +
              '<input type="text" class="cp-input" placeholder="Paste BSC tx hash (0x...)">' +
              '<button type="button" class="cp-btn primary" data-verify="1">Verify</button>' +
            '</div>' +
            '<div class="cp-actions">' +
              '<button type="button" class="cp-btn" data-scan="1">Auto-Detect Incoming Payment</button>' +
              '<button type="button" class="cp-btn primary" data-download="1" style="display:none;">Download Receipt JSON</button>' +
            '</div>' +
            '<div class="cp-status info" style="display:none;"></div>' +
          '</div>' +
          '<div class="cp-foot">Self-custody watch-only checkout. Payments settle directly to the merchant wallet on-chain. No account or password required.</div>' +
        '</div>' +
      '</div>';

    shadow.appendChild(trigger);
    shadow.appendChild(backdrop);
    document.body.appendChild(hostEl);

    ui.trigger = trigger;
    ui.triggerLabel = lbl;
    ui.backdrop = backdrop;
    ui.body = backdrop.querySelector('.cp-body');
    ui.title = backdrop.querySelector('.cp-title');
    ui.sub = backdrop.querySelector('.cp-sub');
    ui.plans = backdrop.querySelector('.cp-plans');
    ui.tabUsdt = backdrop.querySelector('[data-asset="usdt_bep20"]');
    ui.tabBtc = backdrop.querySelector('[data-asset="btc"]');
    ui.warn = backdrop.querySelector('.cp-warn');
    ui.qr = backdrop.querySelector('.cp-qr');
    ui.amt = backdrop.querySelector('.cp-amt');
    ui.addr = backdrop.querySelector('.cp-addr');
    ui.walletLink = backdrop.querySelector('[data-wallet-link="1"]');
    ui.web3Btn = backdrop.querySelector('[data-web3="1"]');
    ui.txInput = backdrop.querySelector('.cp-input');
    ui.downloadBtn = backdrop.querySelector('[data-download="1"]');
    ui.status = backdrop.querySelector('.cp-status');

    backdrop.querySelector('.cp-close').addEventListener('click', closeModal);
    backdrop.addEventListener('click', function (ev) {
      if (ev.target === backdrop) closeModal();
    });
    ui.tabUsdt.addEventListener('click', function () {
      state.asset = 'usdt_bep20';
      setStatus('', '');
      renderModal();
    });
    ui.tabBtc.addEventListener('click', async function () {
      state.asset = 'btc';
      setStatus('', '');
      renderModal();
      await ensureBtcRate();
      if (state.asset === 'btc') renderModal();
    });
    backdrop.querySelector('[data-copy="addr"]').addEventListener('click', function (ev) {
      copyText(ui.addr.textContent || '', ev.currentTarget);
    });
    backdrop.querySelector('[data-copy="amt"]').addEventListener('click', function (ev) {
      var q = currentQuote();
      copyText(q.amountStr, ev.currentTarget);
    });
    ui.web3Btn.addEventListener('click', handleWeb3Pay);
    backdrop.querySelector('[data-verify="1"]').addEventListener('click', handleVerifyTx);
    backdrop.querySelector('[data-scan="1"]').addEventListener('click', handleAutoDetect);
    ui.downloadBtn.addEventListener('click', downloadReceipt);

    state.verifiedReceipt = getStoredReceipt();
    updateTrigger();
  }

  async function openModal(planId) {
    buildUi();
    state.open = true;
    ui.backdrop.classList.add('open');
    try {
      await loadConfig();
      if (planId) state.planId = planId;
      renderModal();
    } catch (err) {
      setStatus('err', 'Failed to load checkout config: ' + String(err.message || err));
    }
  }

  function closeModal() {
    state.open = false;
    if (ui.backdrop) ui.backdrop.classList.remove('open');
  }

  function bindHostButtons() {
    document.addEventListener('click', function (ev) {
      var explicit = ev.target && ev.target.closest ? ev.target.closest('[data-crypto-pay]') : null;
      if (explicit) {
        ev.preventDefault();
        openModal(explicit.getAttribute('data-crypto-pay') || '');
        return;
      }
      var btn = ev.target && ev.target.closest ? ev.target.closest('button, a') : null;
      if (!btn) return;
      var inPricing = btn.closest('#pricing, [id*="pricing" i], [class*="pricing" i]');
      if (!inPricing) return;
      var txt = (btn.textContent || '').trim();
      if (/demo|talk|contact|sales|faq/i.test(txt)) return;
      if (/buy|upgrade|choose|get pro|start pro|subscribe|unlock/i.test(txt)) {
        ev.preventDefault();
        openModal();
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && state.open) closeModal();
    });
  }

  window.V5CryptoPay = {
    __initialized: true,
    open: openModal,
    close: closeModal,
    getReceipt: getStoredReceipt,
    _internal: {
      encodeErc20Transfer: encodeErc20Transfer,
      usdCentsToWei: usdCentsToWei,
      qrSvg: QR.toSvg
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      buildUi();
      bindHostButtons();
    });
  } else {
    buildUi();
    bindHostButtons();
  }
})();
