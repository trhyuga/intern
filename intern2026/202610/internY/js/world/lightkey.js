// 舞台の形が変わる引数だけから作る、焼きこみ光の名前
export const lightKey = (n, o) => [n, ...['floor', 'dark', 'infirm', 'mess', 'aisle', 'seed', 'block', 'openBack', 'open'].filter(k => o[k]).map(k => k[0] + k.length + String(o[k]).replace(/,/g, ''))].join('_');
