const root = document.getElementById("discover");
const input = document.getElementById("query");
const filters = root.querySelector(".filters");
const results = document.getElementById("results");
const years = Array.from(results.querySelectorAll(".year"));
const statusLine = document.getElementById("status");
const clear = document.getElementById("clear");
const reset = document.getElementById("reset");
const url = new URL(location.href);
let filter = url.searchParams.get("filter") || "全部";
input.value = url.searchParams.get("q") || "";

// 只在索引加载时拆分一次。使用 Hugo 实际渲染的标题 ID，保留重复标题的编号。
function splitSections(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const sections = [{ id: "", title: "", text: "" }];
  for (const node of template.content.children) {
    if (/^H[1-6]$/.test(node.tagName) && node.id) {
      sections.push({ id: node.id, title: node.textContent.trim(), text: "" });
    } else {
      sections.at(-1).text += node.textContent.replace(/\s+/g, " ").trim() + " ";
    }
  }
  return sections;
}

function highlight(target, text, term) {
  const start = term ? text.toLowerCase().indexOf(term) : -1;
  if (start < 0) {
    target.textContent = text;
    return;
  }
  const mark = document.createElement("mark");
  mark.textContent = text.slice(start, start + term.length);
  target.append(text.slice(0, start), mark, text.slice(start + term.length));
}

function resultRow(page, section, term) {
  const link = document.getElementById("result").content.firstElementChild.cloneNode(true);
  const title = page.title + (page.draft ? "（草稿）" : "") + (section?.title ? " · " + section.title : "");
  const body = section?.text.trim() || page.summary || page.labels.join(" · ");
  const hit = term ? body.toLowerCase().indexOf(term) : -1;
  let start = hit < 42 ? 0 : hit - 23;
  while (start > 0 && /[a-z0-9]/i.test(body[start - 1])) start--;
  const end = start + 56 + term.length;
  const snippet = (start ? "…" : "") + body.slice(start, end) + (end < body.length ? "…" : "");
  link.href = page.permalink + (section?.id ? "#" + encodeURIComponent(section.id) : "");
  link.querySelectorAll("svg")[page.topic ? 0 : 1].remove();
  link.querySelector("time").textContent = page.date;
  highlight(link.querySelector("strong"), title, term);
  highlight(link.querySelector(".row-copy > span"), snippet, term);
  return link;
}

function setup(pages) {
  const options = new Set(["全部"]);
  if (pages.some(page => !page.topic)) options.add("文章");
  if (pages.some(page => page.topic)) options.add("笔记");
  for (const page of pages) {
    page.labels = [page.topic ? "笔记" : "文章", page.topic, ...(page.tags || [])].filter(Boolean);
    page.sections = splitSections(page.html);
  }
  for (const page of pages) page.labels.forEach(label => options.add(label));
  if (!options.has(filter)) filter = "全部";
  for (const label of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () => {
      filter = label;
      render();
    };
    filters.append(button);
  }

  function render() {
    const q = input.value.trim();
    const term = q.toLowerCase();
    clear.hidden = !q && filter === "全部";
    for (const button of filters.children) {
      button.setAttribute("aria-pressed", String(button.textContent === filter));
    }
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    if (filter === "全部") url.searchParams.delete("filter");
    else url.searchParams.set("filter", filter);
    if (location.href !== url.href) history.replaceState(null, "", url);

    const selected = pages.filter(page => filter === "全部" || page.labels.includes(filter));
    let count = 0;
    if (years.length && !term) {
      const visible = new Set(selected.map(page => page.permalink));
      for (const year of years) {
        for (const row of year.querySelectorAll(".entry-row")) {
          row.hidden = !visible.has(row.getAttribute("href"));
          if (!row.hidden) count++;
        }
        year.hidden = !year.querySelector(".entry-row:not([hidden])");
      }
      results.replaceChildren(...years);
    } else {
      const rows = document.createDocumentFragment();
      for (const page of selected) {
        const hits = term ? page.sections.filter(s =>
          (s.title + " " + s.text).toLowerCase().includes(term)) : [];
        if (!hits.length && [page.title, page.summary, ...page.labels, ...(page.categories || [])]
          .join(" ").toLowerCase().includes(term)) hits.push(null);
        for (const section of hits) {
          rows.append(resultRow(page, section, term));
          count++;
        }
      }
      results.replaceChildren(rows);
    }
    statusLine.textContent = !count ? "没有匹配的内容。" : term ? "找到 " + count + " 条结果" :
      years.length ? "" : "共 " + count + " 篇内容";
    reset.hidden = count > 0 || clear.hidden;
  }

  input.oninput = render;
  clear.onclick = reset.onclick = () => {
    input.value = "";
    filter = "全部";
    render();
    input.focus();
  };
  root.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Escape") return clear.click();
    const rows = Array.from(results.querySelectorAll(".entry-row:not([hidden])"));
    if (event.target === input && event.key === "Enter") return rows[0]?.click();
    const i = rows.indexOf(event.target);
    if (i < 0 && event.target !== input) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (event.key === "ArrowUp" && i <= 0) input.focus();
      else rows[i + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
    }
  });
  render();
}

fetch(root.dataset.index)
  .then(response => {
    if (!response.ok) throw new Error("无法读取索引");
    return response.json();
  })
  .then(setup)
  .catch(() => { statusLine.textContent = "搜索暂时不可用，请刷新后重试。"; });
