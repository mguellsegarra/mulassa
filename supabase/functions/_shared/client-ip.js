// The caller's address, for rate limits: the last X-Forwarded-For hop, the one the platform's proxy appends (a client can
// only put its own text before it). No other header is read. IPv6 by its /64, which one subscriber holds whole.
// Nothing usable: one 'shared' bucket for all.
export function clientIp(headers) {
  const hop = (headers.get('x-forwarded-for') || '').split(',').pop().trim().toLowerCase().replace(/^::ffff:(?=[\d.]+$)/, '');
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(hop)) return hop;
  if (!/^[0-9a-f]*:[0-9a-f:]+$/.test(hop)) return 'shared';
  const [head, tail] = hop.split('::').map(part => part.split(':').filter(Boolean));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return `${groups.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}
