// Bundled with a verified asset table by package-worker.mjs.
// Inline media, including Safari's initial two-byte probe and subsequent seeks.
function movie(bytes, range) {
  const size = bytes.length;
  const headers = new Headers({
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Content-Length': String(size),
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  const parts = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!parts || !(parts[1] || parts[2])) return new Response(bytes, { headers });
  const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
  const end = parts[1] && parts[2] ? Math.min(Number(parts[2]), size - 1) : size - 1;
  if (start > end || start >= size) {
    headers.set('Content-Range', 'bytes */' + size);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(bytes.subarray(start, end + 1), { status: 206, headers });
}
function unpack(key, range) {
  const [type, compressed, encoded] = assets[key];
  const bytes = Uint8Array.from(atob(encoded), (v) => v.charCodeAt(0));
  if (type === 'video/mp4') return movie(bytes, range);
  const body = compressed ? new Response(bytes).body.pipeThrough(new DecompressionStream('gzip')) : bytes;
  return new Response(body, {
    headers: {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': key.startsWith('/assets/') ? 'public,max-age=604800,immutable' : 'no-cache',
    },
  });
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!['GET', 'HEAD'].includes(request.method))
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    const key = url.pathname === '/' ? '/index.html' : url.pathname;
    const result = Object.hasOwn(assets, key)
      ? unpack(key, request.headers.get('Range'))
      : new Response('Not found', { status: 404 });
    return request.method === 'HEAD'
      ? new Response(null, { status: result.status, headers: result.headers })
      : result;
  },
};
