// A printout's page brought up to date in place, instead of put in anew: what is the same stays
// the same element (a painted picture isn't decoded again and doesn't blink, a piece being dragged
// keeps its element), only what changed is changed.

const syncAttrs = (a: Element, b: Element) => {
  for (const { name } of Array.from(a.attributes)) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of Array.from(b.attributes)) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
};

const syncChildren = (a: Node, b: Node) => {
  const was = Array.from(a.childNodes), now = Array.from(b.childNodes);
  now.forEach((y, i) => {
    const x = was[i];
    if (!x) a.appendChild(y);
    else if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) a.replaceChild(y, x);
    else if (x.nodeType === Node.ELEMENT_NODE) {
      syncAttrs(x as Element, y as Element);
      syncChildren(x, y);
    } else if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
  });
  for (let i = was.length - 1; i >= now.length; i--) a.removeChild(was[i]);
};

/** `host`'s markup made `html`, changing only what differs. */
export const morphInto = (host: Element, html: string) => {
  if (!host.firstChild) {
    host.innerHTML = html;
    return;
  }
  const next = document.createElement("div");
  next.innerHTML = html;
  // (the boxes added to pick pieces by are added again once it's drawn)
  host.querySelectorAll("[data-hit]").forEach(e => e.remove());
  syncChildren(host, next);
};
