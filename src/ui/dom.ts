type Child = Node | string | null | undefined | false;

export interface Props {
  class?: string;
  text?: string;
  attrs?: Record<string, string | number | boolean | undefined>;
  style?: Partial<CSSStyleDeclaration>;
  on?: { [K in keyof HTMLElementEventMap]?: (ev: HTMLElementEventMap[K]) => void };
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props.class) el.className = props.class;
  if (props.text !== undefined) el.textContent = props.text;
  for (const [k, v] of Object.entries(props.attrs ?? {})) {
    if (v === undefined || v === false) continue;
    el.setAttribute(k, v === true ? '' : String(v));
  }
  if (props.style) Object.assign(el.style, props.style);
  for (const [type, fn] of Object.entries(props.on ?? {})) el.addEventListener(type, fn as EventListener);
  for (const c of children) if (c) el.append(c);
  return el;
}

const SVG = 'http://www.w3.org/2000/svg';

const PATHS = {
  search: ['M20 20l-3.5-3.5', 'C11,11,7'],
  close: ['M6 6l12 12M18 6L6 18'],
  chevronRight: ['M9 6l6 6-6 6'],
  chevronLeft: ['M15 6l-6 6 6 6'],
  arrowRight: ['M5 12h14M13 6l6 6-6 6'],
  warn: ['M12 3l10 18H2z', 'M12 10v5M12 18v.5'],
  video: ['R3,5,18,14,2', 'M10 9l5 3-5 3z'],
  reset: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5'],
  loop: ['M17 2l4 4-4 4', 'M3 11v-1a4 4 0 0 1 4-4h14', 'M7 22l-4-4 4-4', 'M21 13v1a4 4 0 0 1-4 4H3'],
  download: ['M12 3v12', 'M7 10l5 5 5-5', 'M4 19h16'],
  share: ['M12 15V3', 'M7 8l5-5 5 5', 'M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7'],
  plus: ['M12 5v14M5 12h14'],
  hand: ['M8 13V5a2 2 0 0 1 4 0v6', 'M12 11V9a2 2 0 0 1 4 0v4', 'M16 12a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.5L3 14a2 2 0 0 1 3.4-2L8 14'],
} as const;

export type IconName = keyof typeof PATHS;

export function icon(name: IconName, size = 18, color = 'currentColor', opts: { fill?: string; width?: number } = {}): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', opts.fill ?? 'none');
  svg.setAttribute('stroke', color);
  svg.setAttribute('stroke-width', String(opts.width ?? 2));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of PATHS[name]) {
    let el: SVGElement;
    if (d.startsWith('C')) {
      const [cx, cy, r] = d.slice(1).split(',');
      el = document.createElementNS(SVG, 'circle');
      el.setAttribute('cx', cx!); el.setAttribute('cy', cy!); el.setAttribute('r', r!);
    } else if (d.startsWith('R')) {
      const [x, y, w, hh, rx] = d.slice(1).split(',');
      el = document.createElementNS(SVG, 'rect');
      el.setAttribute('x', x!); el.setAttribute('y', y!); el.setAttribute('width', w!); el.setAttribute('height', hh!); el.setAttribute('rx', rx!);
    } else {
      el = document.createElementNS(SVG, 'path');
      el.setAttribute('d', d);
    }
    svg.append(el);
  }
  return svg;
}

export const warnIcon = (size = 22) => icon('warn', size, '#F5B841', { fill: '#111113' });

export function spinner(): HTMLSpanElement {
  return h('span', { class: 'spin', attrs: { 'aria-hidden': 'true' } });
}

export function header(step: 1 | 2 | 3 | 4, left: Node): DocumentFragment {
  const frag = document.createDocumentFragment();
  frag.append(
    h('div', { class: 'topbar' }, left, h('div', { class: 'stepcount', text: `Step ${step} of 4` })),
    h('div', { class: 'steps', attrs: { 'aria-hidden': 'true' } },
      ...['Card', 'Video', 'Loop', 'Save'].map((label, i) =>
        h('div', { class: `step${i < step ? ' done' : ''}${i === step - 1 ? ' current' : ''}` },
          h('div', { class: 'bar' }), h('div', { class: 'label', text: label })))),
  );
  return frag;
}

export const brand = () => h('div', { class: 'brand', text: 'Metamorph' });

export function backButton(label: string, onClick: () => void): HTMLButtonElement {
  return h('button', { class: 'back', attrs: { type: 'button', 'aria-label': `Back to ${label.toLowerCase()}` }, on: { click: onClick } },
    icon('chevronLeft', 18), label);
}

export function banner(message: string): HTMLDivElement {
  return h('div', { class: 'banner', attrs: { role: 'alert' }, text: message });
}
