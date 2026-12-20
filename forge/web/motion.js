export function enhance() {
  const list = document.querySelector(".list");
  const pause = document.querySelector("#pause");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  new IntersectionObserver(
    ([entry]) => (visible = entry.isIntersecting),
  ).observe(list);
  let paused = reduced.matches,
    start,
    dragged = false;
  const label = () => (pause.textContent = paused ? "Play" : "Pause");
  label();
  pause.onclick = () => {
    paused = !paused;
    label();
  };
  setInterval(() => {
    if (
      !visible ||
      paused ||
      document.hidden ||
      list.matches(":hover,:focus-within") ||
      !list.clientWidth
    )
      return;
    list.scrollTo({
      left:
        list.scrollLeft + list.clientWidth >= list.scrollWidth - 2
          ? 0
          : list.scrollLeft + list.firstElementChild.offsetWidth + 18,
      behavior: "smooth",
    });
  }, 5000);
  list.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      list.scrollBy({
        left: (e.key === "ArrowLeft" ? -1 : 1) * list.clientWidth * 0.7,
      });
    }
  };
  list.onpointerdown = (e) => {
    dragged = false;
    if (e.pointerType === "mouse") start = [e.clientX, list.scrollLeft];
  };
  list.onpointermove = (e) => {
    if (!start || !e.buttons) return;
    const dx = start[0] - e.clientX;
    if (Math.abs(dx) > 5) {
      dragged = true;
      list.setPointerCapture(e.pointerId);
      list.scrollLeft = start[1] + dx;
    }
  };
  window.addEventListener("pointerup", () => (start = null));
  list.onclick = (e) => {
    if (dragged && e.detail) e.stopPropagation();
  };
  const cube = document.querySelector("#cube");
  const rotate = (n) =>
    document
      .querySelector("#volume")
      .setAttribute("transform", "rotate(" + n + ")");
  cube.onpointermove = (e) => {
    if (!reduced.matches)
      rotate(
        35 *
          ((e.clientX - cube.getBoundingClientRect().left) / cube.clientWidth -
            0.5),
      );
  };
  cube.onfocus = () => rotate(reduced.matches ? 0 : 15);
  cube.onblur = cube.onpointerleave = () => rotate(0);
}
