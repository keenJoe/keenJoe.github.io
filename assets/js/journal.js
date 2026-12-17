document.addEventListener("keydown", event => {
  if (event.key !== "/" || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  if (event.target.isContentEditable || event.target.matches("input, textarea, select")) return;
  event.preventDefault();
  const field = document.querySelector("#query");
  if (field) field.focus();
  else document.querySelector(".find").click();
});

const rail = document.getElementById("reader-nav");
if (rail) {
  const toggle = document.getElementById("toggle-nav");
  const narrow = matchMedia("(max-width: 700px)");
  function showRail(open) {
    rail.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.querySelector("span").textContent = open ? "收起目录" : narrow.matches ? "目录" : "展开目录";
  }
  showRail(!narrow.matches);
  toggle.hidden = false;
  toggle.onclick = () => showRail(rail.hidden);
  narrow.addEventListener("change", () => showRail(!narrow.matches));

  // 从搜索或归档进入时，返回原来的筛选和关键词。
  const previous = document.referrer && new URL(document.referrer);
  if (previous && previous.origin === location.origin) {
    const back = document.querySelector(".back");
    const source = [...document.querySelectorAll(".find, .menu-archives, .brand")]
      .find(link => link.pathname === previous.pathname);
    if (source) {
      back.href = previous.href;
      back.textContent = "← 返回" + (source.matches(".find") ? "搜索" : source.matches(".brand") ? "首页" : "归档");
    }
  }
}

const toc = document.querySelector(".section-nav");
if (toc) {
  const links = Array.from(toc.querySelectorAll("a"));
  const blocks = Array.from(document.querySelector(".post-content").children);
  const steps = document.getElementById("section-steps");
  const prev = steps.firstElementChild;
  const next = steps.lastElementChild;

  function selectSection() {
    const index = links.findIndex(link => link.hash === location.hash);
    const selected = links[index];
    const heading = selected?.hash && document.getElementById(decodeURIComponent(selected.hash.slice(1)));
    const focused = heading && blocks.includes(heading);
    let visible = !focused;
    for (const block of blocks) {
      if (focused && /^H[1-6]$/.test(block.tagName) && block.tagName <= heading.tagName) {
        visible = block === heading;
      }
      block.hidden = !visible;
    }
    links.forEach(link => link.removeAttribute("aria-current"));
    (focused ? selected : links[0]).setAttribute("aria-current", "location");
    steps.hidden = !focused;
    if (focused) {
      prev.hidden = index <= 1;
      prev.href = links[index - 1].href;
      next.href = (links[index + 1] || links[0]).href;
      next.textContent = links[index + 1] ? "下一小节 →" : "查看全文 →";
    }
  }

  // 采用原生历史记录，使前进、后退和分享小节地址使用相同的状态。
  [toc, steps].forEach(nav => nav.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link) return;
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    url.hash = link.hash;
    if (url.href !== location.href) history.pushState(null, "", url);
    selectSection();
    window.scrollTo(0, 0);
  }, true));
  window.addEventListener("hashchange", selectSection);
  selectSection();
}
