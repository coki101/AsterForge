export function navigation() {
  const menu = document.querySelector("#toggle"),
    links = document.querySelector("#links");
  function set(open) {
    menu.setAttribute("aria-expanded", String(open));
    links.classList.toggle("expanded", open);
  }
  menu.onclick = () => set(menu.getAttribute("aria-expanded") !== "true");
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target)) set(false);
  });
  document.addEventListener("focusin", (e) => {
    if (!e.target.closest("header")) set(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && links.classList.contains("expanded")) {
      set(false);
      menu.focus();
    }
  });
}
