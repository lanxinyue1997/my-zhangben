/*
 * covers.js —— 账本封面：一组自己画的小插画（矢量，清楚又不占地方），也可以放一张自己的照片
 * 账本上存的 cover：下面的名字之一，或者一张缩小过的照片（data:image/jpeg）。没存的按种类给一张。
 */
(function (root) {
  'use strict';
  function g(x, y, s, r, h) { return '<g transform="translate(' + x + ' ' + y + ')' + (r ? ' rotate(' + r + ')' : '') + (s !== 1 ? ' scale(' + s + ')' : '') + '">' + h + '</g>'; }
  function bg(c) { return '<path fill="' + c + '" d="M0 0h120v150H0z"/>'; }
  function dots(l, c, r) { return '<g fill="' + c + '">' + l.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] || r) + '"/>'; }).join('') + '</g>'; }
  function check(c, w, y) { var s = ''; y = y || 0; for (var i = 0; i * w < 120; i += 2) s += 'M' + i * w + ' ' + y + 'h' + w + 'V150h-' + w + 'z'; for (var j = 0; y + j * w < 150; j += 2) s += 'M0 ' + (y + j * w) + 'h120v' + w + 'H0z'; return '<path fill="' + c + '" opacity=".5" d="' + s + '"/>'; }
  function heart(x, y, s, c, r) { return g(x, y, s, r, '<path fill="' + c + '" d="M0 8C-11 0-9.500-8-4.800-8-2 -8 0-5.800 0-4.300 0-5.800 2-8 4.800-8 9.500-8 11 0 0 8z"/>'); }
  function star(x, y, s, c, r) { return g(x, y, s, r, '<path fill="' + c + '" stroke="' + c + '" stroke-width="2" stroke-linejoin="round" d="M0-7l2 4.800 5.200.4-4 3.400 1.300 5L0 2.900-4.500 5.600l1.300-5-4-3.400 5.200-.4z"/>'); }
  function twinkle(x, y, s, c) { return g(x, y, s, 0, '<path fill="' + c + '" d="M0-7C.6-1.800 1.800-.6 7 0 1.800.6.6 1.800 0 7-.6 1.800-1.800.6-7 0-1.800-.6-.6-1.800 0-7z"/>'); }
  function cloud(x, y, s, c) { return g(x, y, s, 0, '<path fill="' + (c || '#fff') + '" d="M-17 8a7.500 7.500 0 0 1 .8-15A11 11 0 0 1 4-10.500 8.500 8.500 0 0 1 16-4 6.300 6.300 0 0 1 17 8z"/>'); }
  function daisy(x, y, s, c, m, r) { var p = ''; for (var i = 0; i < 8; i++) p += '<ellipse cx="0" cy="-8.500" rx="3.900" ry="6.300" transform="rotate(' + i * 45 + ')"/>'; return g(x, y, s, r || 0, '<g fill="' + c + '">' + p + '</g><circle r="4.600" fill="' + m + '"/>'); }
  function leaf(x, y, s, r, c, v) { return g(x, y, s, r, '<path fill="' + c + '" d="M0 0C-9-6-9-18 0-26 9-18 9-6 0 0z"/><path d="M0 0v-19" stroke="' + v + '" stroke-width="1.300" stroke-linecap="round"/>'); }
  function berry(x, y, s, r) {
    return g(x, y, s, r, '<path fill="#ee4468" d="M0 17C-11 10-14-1-10.500-6.500-7-11 7-11 10.500-6.500 14-1 11 10 0 17z"/><path fill="#fff" opacity=".28" d="M-8-4c-2 4-1 9 2 13-5-5-7-10-2-13z"/>' +
      '<g fill="#ffe0a3"><ellipse cx="-4" cy="-1" rx="1" ry="1.600"/><ellipse cx="4" cy="-1" rx="1" ry="1.600"/><ellipse cx="0" cy="4" rx="1" ry="1.600"/><ellipse cx="-4.500" cy="7" rx="1" ry="1.600"/><ellipse cx="4.500" cy="7" rx="1" ry="1.600"/><ellipse cx="0" cy="11" rx="1" ry="1.600"/></g>' +
      '<path fill="#47a870" d="M0-7c-4 3-8 2-10-1 3 0 4-1 5-2-2-1-3-3-3-4 3-.5 6 .5 8 3 2-2.500 5-3.500 8-3 0 1-1 3-3 4 1 1 2 2 5 2-2 3-6 4-10 1z"/><path d="M0-9c0-3 1-5 3-6" fill="none" stroke="#47a870" stroke-width="1.800" stroke-linecap="round"/>');
  }
  function lemon(x, y, s, r, c) { var p = ''; for (var i = 0; i < 8; i++) p += '<path fill="' + (c || '#ffd84a') + '" d="M0-2.500C-3-8-4.800-12-4-13.600-1.500-15 1.500-15 4-13.600 4.800-12 3-8 0-2.500z" transform="rotate(' + i * 45 + ')"/>'; return g(x, y, s, r, '<circle r="18.500" fill="' + (c ? '#ff9d3c' : '#ffc61f') + '"/><circle r="16" fill="#fffbe6"/>' + p); }
  function face(y, o) { return '<g fill="#5a2b38"><circle cx="-5" cy="' + y + '" r="1.300"/><circle cx="5" cy="' + y + '" r="1.300"/></g><path d="M-2 ' + (y + 2) + 'q2 2.300 4 0" fill="none" stroke="#5a2b38" stroke-width="1.200" stroke-linecap="round"/><g fill="#ff8fa6" opacity=".8"><ellipse cx="-9" cy="' + (y + 2.5) + '" rx="2.200" ry="1.400"/><ellipse cx="9" cy="' + (y + 2.5) + '" rx="2.200" ry="1.400"/></g>'; }
  function coin(x, y, s) { return g(x, y, s, 0, '<circle r="9" fill="#ffb92e"/><circle r="6.800" fill="#ffd768"/><path d="M-2.800-3.500L0 0l2.800-3.500M0 0v4.300M-2.600 1h5.200" fill="none" stroke="#b36a00" stroke-width="1.400" stroke-linecap="round" stroke-linejoin="round"/>'); }
  function mug(x, y, s, r, c, d) { return g(x, y, s, r, '<path d="M14-6h5c6 0 6 15-4 15" fill="none" stroke="' + d + '" stroke-width="4"/><path fill="' + c + '" d="M-16-12h32v17c0 8-5 12-11 12H-5c-6 0-11-4-11-12z"/><path fill="#fff" opacity=".35" d="M-16-12h32v4h-32z"/>' + heart(0, 2, .7, '#fff')); }

  var ART = {
    yan: ['小砚', '<image href="img/yan-cover.webp" width="120" height="156" y="-2" preserveAspectRatio="xMidYMid slice"/>'],
    berry: ['草莓', function () { return bg('#ffd3dc') + check('#ffe4ea', 15) + berry(34, 34, 1.15, -14) + berry(88, 26, .85, 18) + berry(82, 78, 1.35, 10) + berry(28, 98, 1, 16) + berry(68, 128, .95, -12) + heart(58, 54, .6, '#fff') + heart(104, 116, .7, '#fff', 12) + heart(20, 66, .5, '#fff', -14) + heart(112, 52, .45, '#fff'); }],
    coffee: ['咖啡', function () {
      return bg('#ffeeda') + dots([[20, 18], [46, 30], [72, 16], [98, 32], [110, 10], [16, 46], [104, 58], [22, 76]], '#ffdcb5', 2.6) + '<path fill="#f7a8b8" d="M0 112h120v38H0z"/>' + check('#fff', 9.5, 112) +
        '<path d="M50 48c-5-6 5-9 0-16M62 46c-5-7 6-10 0-18M74 48c-5-6 5-9 0-16" fill="none" stroke="#e3b690" stroke-width="2.600" stroke-linecap="round"/><ellipse cx="62" cy="117" rx="38" ry="7" fill="#fff"/><ellipse cx="62" cy="115.500" rx="29" ry="4.500" fill="#f3dfd0"/>' +
        '<path d="M86 68h7c10 0 9 25-9 25" fill="none" stroke="#fff" stroke-width="6"/><path fill="#fff" d="M34 60h56v22c0 21-11 33-28 33S34 103 34 82z"/><ellipse cx="62" cy="60" rx="28" ry="7" fill="#f7e9de"/><ellipse cx="62" cy="61" rx="24" ry="5" fill="#a8683f"/><path fill="#f9dcc0" d="M62 65c-10-2.500-9-6-4.600-6 2.500 0 4.600 1 4.600 1.700 0-.7 2.100-1.700 4.600-1.700 4.400 0 5.400 3.500-4.600 6z"/>' + heart(62, 88, 1.25, '#f0567a') + star(100, 92, .9, '#ffc85a', 12);
    }],
    lemon: ['柠檬', function () { return bg('#fff0ad') + dots([[60, 12], [12, 62], [104, 64], [56, 84], [18, 138], [70, 142]], '#fff', 2.2) + lemon(30, 30, 1.15, 10) + lemon(92, 46, .95, 20, '#ffbb62') + lemon(32, 96, .9, 0, '#ffbb62') + lemon(86, 112, 1.3, 14) + leaf(54, 46, .95, 40, '#6cc08b', '#4b9f6c') + leaf(60, 50, .85, 92, '#8bd3a3', '#5eae7d') + leaf(104, 84, .7, -30, '#6cc08b', '#4b9f6c') + leaf(50, 132, .8, -60, '#8bd3a3', '#5eae7d'); }],
    sea: ['海边', function () {
      return bg('#bfe6fb') + '<circle cx="90" cy="30" r="14" fill="#ffd25e"/><circle cx="90" cy="30" r="19" fill="#ffd25e" opacity=".3"/>' + cloud(34, 30, 1, '#fff') + cloud(74, 50, .6, '#fff') +
        '<path fill="#7cc8ee" d="M0 78q10-6 20 0t20 0 20 0 20 0 20 0 20 0v72H0z"/><path fill="#fff" d="M62 40c14 10 20 24 21 39H62z"/><path fill="#ff8ba0" d="M58 46c-10 9-15 20-16 33h16z"/><path d="M60 36v48" stroke="#8a5a44" stroke-width="2.200" stroke-linecap="round"/><path fill="#f0567a" d="M34 83h53c-3 9-9 13-16 13H50c-8 0-13-4-16-13z"/><path d="M37 88h47" stroke="#fff" stroke-width="2"/>' +
        '<path fill="#4fb0e2" d="M0 98q10-6 20 0t20 0 20 0 20 0 20 0 20 0v52H0z"/><path fill="#ffe2ae" d="M0 128q30-12 62-4t58-6v32H0z"/><path fill="#fff" opacity=".8" d="M0 124q30-12 62-4t58-6v5q-26 14-58 6T0 129z"/>' + star(30, 140, .9, '#ff9a6b', 10) + g(88, 138, .8, 0, '<path fill="#ffb3c2" d="M0 9C-13 9-14-7 0-9 14-7 13 9 0 9z"/><path d="M0 8v-15M-4 8l-4-12M4 8l4-12" stroke="#fff" stroke-width="1.500"/>');
    }],
    cloud: ['彩虹', function () {
      return bg('#dcd0fb') + [['#ff8fa6', 46], ['#ffc46b', 38], ['#9be0bd', 30], ['#8cc8f5', 22]].map(function (a) { return '<path d="M' + (60 - a[1]) + ' 98a' + a[1] + ' ' + a[1] + ' 0 0 1 ' + a[1] * 2 + ' 0" fill="none" stroke="' + a[0] + '" stroke-width="8"/>'; }).join('') + g(22, 98, 1.25, 0, cloud(0, 0, 1) + face(-1)) + g(99, 98, 1.25, 0, cloud(0, 0, 1) + face(-1)) +
        star(30, 28, 1, '#fff3a8', -12) + star(92, 24, .75, '#fff3a8', 14) + twinkle(60, 30, .9, '#fff') + twinkle(108, 52, .6, '#fff') + twinkle(12, 56, .6, '#fff') + heart(60, 128, .9, '#ff9bb0') + twinkle(28, 134, .7, '#fff') + twinkle(94, 136, .7, '#fff');
    }],
    daisy: ['小雏菊', function () { return bg('#bfead6') + leaf(40, 60, .9, 120, '#7cc8a0', '#56a77d') + leaf(84, 60, .9, -50, '#7cc8a0', '#56a77d') + leaf(66, 118, .9, 30, '#7cc8a0', '#56a77d') + leaf(20, 112, .8, -20, '#7cc8a0', '#56a77d') + daisy(34, 36, 1.35, '#fff', '#ffc53d') + daisy(92, 30, .9, '#ffd5de', '#ffc53d', 20) + daisy(84, 86, 1.55, '#fff', '#ffc53d', 12) + daisy(28, 94, 1, '#ffd5de', '#ffc53d', 8) + daisy(50, 130, 1.05, '#fff', '#ffc53d', 20) + daisy(104, 132, .75, '#ffe9a8', '#f59a3c') + dots([[62, 18], [60, 62], [110, 58], [12, 64], [78, 124], [14, 136]], '#fff', 2); }],
    gift: ['礼物', function () {
      return bg('#ff9fab') + dots([[18, 20], [40, 12], [100, 22], [108, 46], [14, 52], [110, 100], [12, 104]], '#fff', 2.2) + heart(30, 36, .7, '#fff', -16) + heart(94, 40, .6, '#ffe08a', 14) + star(64, 22, .7, '#ffe08a') + '<ellipse cx="60" cy="130" rx="42" ry="5" fill="#e8707f" opacity=".5"/><path fill="#fff8f2" d="M26 80h68v44c0 3-2 5-5 5H31c-3 0-5-2-5-5z"/>' + '<path fill="#ffe3e8" d="M26 80h68v8H26z"/><path fill="#e63a5e" d="M52 80h16v49H52z"/><path fill="#fff" d="M21 66h78c2 0 3 1 3 3v9c0 2-1 3-3 3H21c-2 0-3-1-3-3v-9c0-2 1-3 3-3z"/><path fill="#e63a5e" d="M52 66h16v15H52z"/>' +
        '<path fill="#f4567a" d="M60 65C44 65 30 58 33 48c3-9 19-5 27 17zM60 65c16 0 30-7 27-17-3-9-19-5-27 17z"/><path fill="#c9264c" d="M58 62c-7-1-16-4-15-9 1-3 9-1 15 9zM62 62c7-1 16-4 15-9-1-3-9-1-15 9z"/><circle cx="60" cy="64" r="5" fill="#ff7d97"/>' + heart(39, 106, .8, '#ffb9c5') + heart(81, 106, .8, '#ffb9c5');
    }],
    grow: ['小芽', function () {
      return bg('#d5f2dc') + cloud(26, 30, .75, '#fff') + cloud(98, 46, .6, '#fff') + '<circle cx="92" cy="22" r="8" fill="#ffd25e"/>' + '<path d="M60 102C60 80 58 64 60 46" fill="none" stroke="#4ba972" stroke-width="4" stroke-linecap="round"/>' + leaf(60, 84, 1.15, -62, '#6cc98f', '#3f9a66') + leaf(60, 74, 1.15, 62, '#58ba7e', '#3f9a66') + leaf(60, 58, .85, -48, '#8bdba7', '#53ad77') + coin(60, 38, 1.5) + coin(28, 78, .8) + coin(94, 68, .8) +
        '<path fill="#ff9f7a" d="M37 104h46l-5 28c-.5 3-3 5-6 5H48c-3 0-5.500-2-6-5z"/><path fill="#f5845c" d="M33 98h54c2 0 3 1 3 3v5c0 2-1 3-3 3H33c-2 0-3-1-3-3v-5c0-2 1-3 3-3z"/>' + g(60, 121, 1.1, 0, face(-1)) + '<path fill="#a8dfb8" d="M0 137h120v13H0z"/>';
    }],
    plane: ['环球', function () {
      return bg('#a9dbfb') + cloud(28, 28, .8, '#fff') + cloud(100, 18, .6, '#fff') + '<circle cx="60" cy="98" r="37" fill="#5db4ee"/><path fill="#86d6a8" d="M34 72c8-7 20-10 28-8 2 6-4 9-9 10-4 6-2 10-10 12-6 2-13-4-9-14zM74 78c9-3 17 3 20 10-1 8-6 9-12 8-7-1-13-10-8-18zM42 108c9-3 20 2 20 11 0 7-6 12-12 12-10-4-15-13-8-23zM80 112c5-2 9 0 9 3-2 7-6 11-11 13-3-5-3-12 2-16z"/><circle cx="60" cy="98" r="37" fill="none" stroke="#fff" stroke-width="3"/>' +
        '<path d="M14 84C22 44 60 34 92 46" fill="none" stroke="#fff" stroke-width="2.400" stroke-dasharray="1 6" stroke-linecap="round"/>' + g(96, 48, 1.15, 14, '<path fill="#fff" d="M17 0c0 2.600-4 4-8 4H-11l-7-9h5l4 4h6L-9-13h6L8-4c5 0 9 1.500 9 4z"/><path fill="#ff7d97" d="M-3 2h9L-3 13h-5z"/><circle cx="9" cy="-.5" r="1.400" fill="#5db4ee"/>') + g(24, 124, 1, -8, '<path fill="#f3b36b" d="M-14-11h28v22h-28z"/><path fill="#ffdca6" d="M-4-11h8v22h-8z"/>' + heart(0, 1, .55, '#e63a5e')) + heart(104, 128, .8, '#fff', 12);
    }],
    cheers: ['碰杯', function () { return bg('#e2d8fd') + dots([[16, 24], [34, 42], [102, 30], [84, 14], [110, 66], [12, 74], [100, 136], [20, 134]], '#fff', 2.2) + '<path d="M60 44V30M46 48l-7-11M74 48l7-11" stroke="#ffb02e" stroke-width="3.400" stroke-linecap="round"/>' + g(37, 84, 1.25, 12, mug(0, 0, 1, 0, '#ff8ba3', '#ff8ba3')).replace('M14-6h5c6 0 6 15-4 15', 'M-14-6h-5c-6 0-6 15 4 15') + g(84, 84, 1.25, -12, mug(0, 0, 1, 0, '#8a6bdc', '#8a6bdc')) + '<path fill="#fff" d="M17 65c3-7 9-6 11-3 4-5 11-3 12 1 6-2 10 2 9 7-9 4-22 1-32-5zM103 65c-3-7-9-6-11-3-4-5-11-3-12 1-6-2-10 2-9 7 9 4 22 1 32-5z"/>' + heart(60, 124, 1.15, '#ff8ba3') + heart(38, 130, .6, '#fff', -14) + heart(82, 130, .6, '#fff', 14); }],
    home: ['小屋', function () {
      return bg('#ffe2bd') + cloud(30, 26, .8, '#fff') + cloud(96, 38, .65, '#fff') + '<path fill="#a5dcae" d="M0 118q30-12 60-3t60-3v38H0z"/><path fill="#f58a6c" d="M84 44h10v20H84z"/><path fill="#fff8f0" d="M30 74h62v50H30z"/><path fill="#f0567a" d="M61 38l42 38c2 3 0 6-4 6H23c-4 0-6-3-4-6z"/><path fill="#ff8ba3" d="M61 38l42 38c1 1 1 2 0 3L61 46 19 79c-1-1-1-2 0-3z"/>' +
        '<path fill="#b9734b" d="M52 124V104c0-12 18-12 18 0v20z"/><circle cx="66" cy="111" r="1.500" fill="#ffd25e"/><g fill="#9bd4f5" stroke="#f3cfa6" stroke-width="2.400"><path d="M36 92h11v12H36zM76 92h11v12H76z"/></g>' + heart(61, 70, .9, '#fff') + daisy(18, 128, .6, '#fff', '#ffc53d') + daisy(104, 130, .65, '#ffd5de', '#ffc53d') + daisy(88, 140, .5, '#fff', '#ffc53d') + daisy(34, 140, .5, '#ffd5de', '#ffc53d');
    }],
    night: ['晚安', function () {
      return bg('#4a4489') + '<path fill="#5d55a3" d="M0 0h120v60H0z" opacity=".55"/>' + '<circle cx="74" cy="48" r="23" fill="#ffe7a0"/><circle cx="74" cy="48" r="30" fill="#ffe7a0" opacity=".16"/><circle cx="67" cy="42" r="4" fill="#f7d37a"/><circle cx="82" cy="56" r="3" fill="#f7d37a"/><circle cx="80" cy="40" r="2" fill="#f7d37a"/>' + star(24, 30, .8, '#fff3a8', -12) + twinkle(40, 62, .8, '#fff') + twinkle(104, 24, .6, '#fff') + twinkle(20, 72, .5, '#fff') + twinkle(106, 80, .7, '#fff') + cloud(36, 92, .8, '#8d84cf') + cloud(94, 98, .7, '#8d84cf') +
        '<path fill="#6c63b5" d="M0 116q28-20 58-6t62-8v48H0z"/><path fill="#877ecb" d="M0 132q34-16 66-4t54-4v26H0z"/><path fill="#2e2a5e" d="M52 128c-3-14 2-22 6-25l-1-9 5 5h6l5-5-1 9c6 4 9 13 7 25z"/><path d="M78 126c9 1 12-7 8-13" fill="none" stroke="#2e2a5e" stroke-width="4" stroke-linecap="round"/><g fill="#ffe08a"><circle cx="61.500" cy="106" r="1.300"/><circle cx="68.500" cy="106" r="1.300"/></g>';
    }]
  };
  var KIND = { daily: 'yan', gift: 'gift', invest: 'grow', loan: 'cheers', biz: 'plane', plain: 'berry' }, made = {}, PHOTO = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]{100,120000}$/;
  function ok(c) { return typeof c === 'string' && (Object.prototype.hasOwnProperty.call(ART, c) || PHOTO.test(c)); }
  function html(c, kind) {
    if (!ok(c)) c = KIND[kind] || 'berry';
    if (PHOTO.test(c)) return '<img src="' + c + '" alt="">';
    return made[c] || (made[c] = '<svg viewBox="0 0 120 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + (typeof ART[c][1] === 'function' ? ART[c][1]() : ART[c][1]) + '</svg>');
  }
  root.Covers = { LIST: Object.keys(ART), name: function (c) { return ART[c] ? ART[c][0] : '照片'; }, ok: ok, html: html, of: function (b) { return ok(b.cover) ? b.cover : KIND[b.kind] || 'berry'; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Covers;
})(typeof window !== 'undefined' ? window : globalThis);
