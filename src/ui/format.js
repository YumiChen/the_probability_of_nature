export const percent = (p) => `${+(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`;
export const expected = (v) => String(+v.toFixed(v >= 100 ? 0 : 1));
export const signed = (v, digits = 0) => {
  const s = +Math.abs(v).toFixed(digits);
  return s === 0 ? '0' : `${v > 0 ? '+' : '−'}${s}`;
};
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') for (const [name, value] of Object.entries(v)) node.style.setProperty(name, value);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}
