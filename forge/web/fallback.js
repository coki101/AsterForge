// Orthographic alternative for reduced motion, offline mode and WebGL loss.
export function schematic(logo) {
  const layer = (y, w, h, color) =>
    `<g transform="translate(0 ${y}) scale(${w})"><path d="M-174 0 0 -86 174 0 0 86Z" fill="${color}" stroke="#88acb7"/><path d="M-174 0 0 86 174 0v${h}L0 ${86 + h} -174 ${h}Z" fill="url(#face)" stroke="#51867d"/><path d="M-174 ${h} 0 ${86 + h} 174 ${h}" stroke="#54f5b0" stroke-width="3"/></g>`;
  return `<svg viewBox="-300 -270 600 540" aria-hidden="true"><defs><linearGradient id="face"><stop stop-color="#12272b"/><stop offset=".49" stop-color="#425a65"/><stop offset=".5" stop-color="#10202b"/><stop offset="1" stop-color="#062124"/></linearGradient></defs>
<g fill="none" stroke="#367364"><ellipse cy="111" rx="247" ry="107"/><ellipse cy="111" rx="258" ry="117" stroke-dasharray="2 7" stroke-width="5"/><ellipse rx="252" ry="114" transform="rotate(-24)" stroke-dasharray="3 8"/></g>
${layer(89, 1, 29, "#284044")}${layer(25, 0.9, 16, "#275759")}${layer(-33, 0.8, 17, "#334953")}${layer(-155, 0.43, 190, "#72efc2")}
<g transform="translate(-65 -140) skewY(26) scale(1.13)">${logo.replace("<svg ", '<svg width="48" height="48" ')}</g>
${Array.from({ length: 36 }, (_, i) => `<circle cx="${Math.sin(i) * 232}" cy="${Math.cos(i) * 170}" r="${(i % 4) + 1}" fill="#54f5b0"/>`).join("")}</svg>`;
}
