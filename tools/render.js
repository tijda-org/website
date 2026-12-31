/*
 * แปลงไฟล์ content/<ภาษา>/*.md เป็น HTML
 * ใช้ร่วมกันสองที่: tools/build.mjs (สร้างหน้าเว็บจริง) และ js/app.js (ดูตัวอย่างสดบน localhost)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./marked.umd.js"), require("../js/shapes.js"));
  } else {
    root.TijdaRender = factory(root.marked, SHAPES);
  }
})(globalThis, (marked, SHAPES) => {
  const PAGES = ["home", "about", "activities", "membership", "news", "contact", "droidcup"];
  const LANGS = ["th", "en"];
  const EMBED = /^!\[\[(.+?)\]\]\s*$/;
  const GRADIENT = [
    [0, "#ffb81c"],
    [0.22, "#ff7a1a"],
    [0.4, "#ff2f77"],
    [0.56, "#c026d3"],
    [0.72, "#6d2be8"],
    [0.88, "#3b82f0"],
    [1, "#22cfc6"],
  ];

  const esc = (text = "") =>
    text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const stripTags = (html) =>
    html
      .replace(/<[^>]+>/g, "")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .trim();
  const fileOf = (page) => (page === "home" ? "" : `${page}.html`);
  const shapesOf = (meta) => (meta.figure || "robot").split(",").map((name) => name.trim());

  /* แยกส่วนตั้งค่า (ระหว่าง ---) ออกจากเนื้อหา และตัดคอมเมนต์ทิ้ง */
  function parse(source) {
    const text = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
    const match = text.match(/^---\n([\s\S]*?)\n---\n?/);
    const meta = {};
    for (const line of match ? match[1].split("\n") : []) {
      const colon = line.indexOf(":");
      if (colon > 0) meta[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
    }
    const body = (match ? text.slice(match[0].length) : text).replace(/<!--[\s\S]*?-->/g, "").trim();
    return { meta, body };
  }

  /* แยกเนื้อหาเป็นรายการตามหัวข้อ ### */
  function splitItems(body) {
    return body
      .split(/^(?=### )/m)
      .filter((part) => part.startsWith("### "))
      .map((part) => {
        const [heading, ...rest] = part.split("\n");
        return { title: heading.slice(4).trim(), body: rest.join("\n").trim() };
      });
  }

  /* ข้อมูลจาก .md ที่นำไปใช้กับ JSON-LD และ llms.txt */
  function parsePeople(body) {
    return splitItems(body).map(({ title, body: text }) => ({
      name: title,
      image: (text.match(/!\[.*?\]\((.+?)\)/) || [])[1],
      role: text.replace(/!\[.*?\]\(.+?\)/, "").trim(),
    }));
  }

  function parseContact(body) {
    const find = (pattern) => (body.match(pattern) || [])[1];
    const address = splitItems(body).find((item) => !item.body.includes("]("));
    return {
      email: find(/\(mailto:(.+?)\)/),
      telephone: find(/\(tel:(.+?)\)/),
      line: find(/\((https:\/\/line\.me\/.+?)\)/),
      address: address && address.body,
    };
  }

  async function renderPage({ page, lang, read }) {
    const base = lang === "th" ? "" : "../";
    let figures = 0;

    const pageUrl = (name, to = lang) => {
      const folder = to === lang ? "" : to === "en" ? "en/" : "../";
      return folder + fileOf(name) || "./";
    };
    const asset = (path) => (/^(https?:)?\//.test(path) ? path : base + encodeURI(path));

    const markdown = (text) =>
      marked
        .parse(text)
        .replace(/href="([\w-]+)\.md(#[^"]*)?"/g, (_, name, hash = "") => `href="${pageUrl(name)}${hash}"`)
        .replace(/<a href="(https?:[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener"')
        .replace(
          /<img src="([^"]+)"/g,
          (_, src) => `<img src="${asset(decodeURI(src))}" loading="lazy" decoding="async"`,
        )
        .replace(/<table>/g, '<div class="scroll" tabindex="0"><table>')
        .replace(/<\/table>/g, "</table></div>")
        .trim();

    const figure = (name) => {
      const id = `gradient-${++figures}`;
      const stops = GRADIENT.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join("");
      /* +.01 ทำให้แถบที่ยาวเป็นศูนย์ยังวาดเป็นจุดกลม */
      const lines = (SHAPES[name] || SHAPES.robot)
        .map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2 + 0.01}" y2="${y2}"/>`)
        .join("");
      return `<svg class="fig" viewBox="20 20 360 360" aria-hidden="true"><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="30" y1="60" x2="370" y2="340">${stops}</linearGradient><g stroke="url(#${id})" stroke-width="40">${lines}</g></svg>`;
    };

    const site = parse(await read("site.md"));
    const sample = (meta) => (meta.sample === "true" ? `<p class="sample">${esc(site.meta.sample_label)}</p>` : "");

    /* ย่อหน้าที่มีแต่รูป: แสดงเป็นรูปย่อพร้อมคำบรรยายจาก [คำอธิบาย] ขยายเมื่อชี้เมาส์ และกดเพื่อเปิดรูปเต็ม */
    const thumbnails = (html) =>
      html.replace(/<p>((?:<img [^>]+>\s*)+)<\/p>/g, (_, images) => {
        const cards = images.match(/<img [^>]+>/g).map((image) => {
          const [, src] = image.match(/src="([^"]+)"/);
          const [, alt] = image.match(/alt="([^"]*)"/);
          return `<figure><a href="${src}" target="_blank" rel="noopener">${image}</a><figcaption>${alt}</figcaption></figure>`;
        });
        return `<div class="thumbs">${cards.join("")}</div>`;
      });

    const layouts = {
      text: async (body) => `<div class="body">${await flow(body)}</div>`,
      list: (body) => items(body, "rows"),
      columns: (body) => items(body, "cols"),
      steps: (body) => items(body, "steps"),
      accordion: (body) => `<div class="body folds">${splitItems(body)
        .map(
          (item, i) => `
        <details${i === 0 ? " open" : ""}>
          <summary><h3>${esc(item.title)}</h3></summary>
          <div>${thumbnails(markdown(item.body))}</div>
        </details>`,
        )
        .join("")}
      </div>`,
      people: (body) => `<div class="body people">${parsePeople(body)
        .map(
          ({ name, image, role }) => `
        <div>
          <p class="pic"><img src="${asset(image)}" alt="${esc(name)}" loading="lazy" decoding="async"></p>
          <h3>${name
            .split(/\s+/)
            .map((word) => `<span>${esc(word)}</span>`)
            .join(" ")}</h3>
          <p>${esc(role)}</p>
        </div>`,
        )
        .join("")}
      </div>`,
    };

    function items(body, className) {
      return `<div class="body ${className}">${splitItems(body)
        .map(
          (item) => `
        <div>
          <h3>${esc(item.title)}</h3>
          ${markdown(item.body)}
        </div>`,
        )
        .join("")}
      </div>`;
    }

    /* เนื้อหาที่มีบรรทัด ![[ไฟล์.md]] แทรกอยู่ */
    async function flow(body) {
      const out = [];
      let text = [];
      const flush = () => {
        if (text.join("").trim()) out.push(markdown(text.join("\n")));
        text = [];
      };
      for (const line of body.split("\n")) {
        const embed = line.match(EMBED);
        if (!embed) {
          text.push(line);
          continue;
        }
        flush();
        out.push(await block(embed[1]));
      }
      flush();
      return out.join("\n");
    }

    async function block(path) {
      const { meta, body } = parse(await read(path));
      return meta.layout === "post" ? post(meta, body) : section(path, meta, body);
    }

    async function section(path, meta, body) {
      const layout = layouts[meta.layout] ? meta.layout : "text";
      const id = meta.id || path.split("/").pop().replace(/\.md$/, "");
      const classes = ["sec", meta.background === "tint" && "tint", layout === "columns" && "wide"]
        .filter(Boolean)
        .join(" ");
      /* collapse: open หรือ closed ทำให้ซ่อนและแสดงได้ทั้งส่วน */
      if (meta.collapse) {
        return `
  <section class="${classes} fold" id="${id}">
    <details class="wrap"${meta.collapse === "open" ? " open" : ""}>
      <summary><h2>${esc(meta.title)}</h2>${meta.lead ? `<p>${esc(meta.lead)}</p>` : ""}${sample(meta)}</summary>
      ${await layouts[layout](body)}
    </details>
  </section>`;
      }
      return `
  <section class="${classes}" id="${id}">
    <div class="wrap">
      <div class="side"><h2>${esc(meta.title)}</h2>${meta.lead ? `<p>${esc(meta.lead)}</p>` : ""}${sample(meta)}</div>
      ${await layouts[layout](body)}
    </div>
  </section>`;
    }

    function post(meta, body) {
      const locale = lang === "th" ? "th-TH" : "en-GB";
      const date = /^\d{4}-\d\d-\d\d$/.test(meta.date || "")
        ? `<time datetime="${meta.date}">${new Date(`${meta.date}T00:00`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}</time>`
        : "";
      const picture = meta.logo
        ? `<img class="event-logo" src="${asset(meta.logo)}" alt="${esc(meta.title)}" loading="lazy" decoding="async">`
        : meta.image
          ? `<img class="thumb" src="${asset(meta.image)}" alt="${esc(meta.title)}" loading="lazy" decoding="async">`
          : meta.figure
            ? figure(meta.figure)
            : "";
      return `
        <article class="post">
          <div>${picture || date}</div>
          <div><h3>${esc(meta.title)}</h3>${picture && date}${sample(meta)}${markdown(body)}</div>
        </article>`;
    }

    const { meta, body } = parse(await read(`${page}.md`));
    const start = body.search(/^!\[\[/m);
    const intro = markdown(start < 0 ? body : body.slice(0, start));
    const sections = start < 0 ? "" : await flow(body.slice(start));

    /* site.md: หัวข้อ ## แรกคือเมนู หัวข้อที่สองคือท้ายเว็บ */
    const [menuText, footText] = site.body.split(/^## .*$/m).slice(1);
    const menu = markdown(menuText);
    const current = pageUrl(page);
    const langLink = (to, label, name) =>
      `<a href="${pageUrl(page, to)}" lang="${to}" hreflang="${to}" aria-label="${name}"${to === lang ? ' aria-current="true"' : ""}>${label}</a>`;

    /* หน้าที่ระบุ logo: แสดงโลโก้แทนรูปแถบสี */
    const emblem = meta.logo
      ? `<div class="page-logo"><img src="${asset(meta.logo)}" alt="${esc(meta.logo_alt || meta.title)}"></div>`
      : `<div data-shapes="${shapesOf(meta).join(" ")}">${figure(shapesOf(meta)[0])}</div>`;

    return {
      meta,
      site: site.meta,
      title:
        page === "home" ? `${site.meta.name} (${site.meta.title_suffix})` : `${meta.title} | ${site.meta.title_suffix}`,
      description: meta.description || meta.lead,
      header: `
  <div class="wrap">
    <a class="logo" href="${pageUrl("home")}"><img src="${asset(site.meta.logo)}" alt="${esc(site.meta.name)}"></a>
    <nav id="nav" aria-label="${esc(site.meta.menu_label)}">${menu.replace(`href="${current}"`, `href="${current}" aria-current="page"`)}</nav>
    <div class="lang">${langLink("th", "TH", "ภาษาไทย")}${langLink("en", "EN", "English")}</div>
    <button class="menu" type="button" aria-expanded="false" aria-controls="nav">${esc(site.meta.menu_label)}</button>
  </div>
`,
      main: `
  <div class="head ${page === "home" ? "home" : "inner"}">
    <div class="wrap">
      <div>
        <h1>${esc(meta.title)}</h1>
        <p class="lead">${esc(meta.lead)}</p>
        ${intro}
      </div>
      ${emblem}
    </div>
  </div>${sections}
`,
      footer: `
  <div class="wrap">
    <div class="logo"><img src="${asset(site.meta.logo_dark)}" alt="" loading="lazy"></div>
    <div>${markdown(footText)}</div>
    ${menu}
  </div>
`,
    };
  }

  return { PAGES, LANGS, EMBED, esc, stripTags, fileOf, parse, parsePeople, parseContact, renderPage };
});
