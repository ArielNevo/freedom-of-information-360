/**
 * Reads one data file of the site. On a server: fetch.
 * Opened with a double click on index.html (the office edition, no server): a browser fetches no file there,
 * so the same file comes as a small script next to it, "<name>.js", made by deploy/wrap_for_file.mjs.
 * `path` is relative to the site, such as "data/core.json"; `url` is the address on a server.
 */
type Win = Window & { __foi?: (path: string, value: unknown) => void };
export const AS_FILE = typeof __OFFICE__ !== 'undefined' && __OFFICE__ && typeof location !== 'undefined' && location.protocol === 'file:';
const waiting = new Map<string, (v: unknown) => void>();
if (AS_FILE) (window as Win).__foi = (path, value) => { waiting.get(path)?.(value); waiting.delete(path); };

export function load<T>(path: string, url: string, text = false): Promise<T> {
  if (!AS_FILE) return fetch(url, { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return (text ? r.text() : r.json()) as Promise<T>; });
  return new Promise<T>((ok, no) => {
    const s = document.createElement('script'), fail = () => { waiting.delete(path); s.remove(); no(new Error(`${path}: not found`)); };
    waiting.set(path, (v) => { s.remove(); ok(v as T); });
    s.onerror = fail;
    s.onload = () => { if (waiting.has(path)) fail(); };
    s.src = `./${path.split('/').map(encodeURIComponent).join('/')}.js`;
    document.head.appendChild(s);
  });
}
