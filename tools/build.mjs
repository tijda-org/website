/*
 * สร้างหน้าเว็บจากไฟล์ .md:  node tools/build.mjs
 * ได้หน้า HTML ทั้งสองภาษา, 404.html, sitemap.xml, robots.txt, llms.txt และ llms-full.txt
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://www.tijda.org";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { PAGES, LANGS, EMBED, esc, fileOf, parse, parsePeople, parseContact, renderPage } = createRequire(
  import.meta.url,
)("./render.js");

const PAGE_TYPE = { about: "AboutPage", contact: "ContactPage", activities: "CollectionPage" };
const OG_LOCALE = { th: "th_TH", en: "en_US" };

const reader = (lang) => (path) => readFile(join(ROOT, "content", lang, path), "utf8");
/* หน้าที่ประกาศที่อยู่แบบสั้น เช่น www.tijda.org/droidcup (GitHub Pages เปิด droidcup.html ให้เอง) */
const SHORT_URL = new Set(["droidcup"]);
const address = (page, lang) =>
  `${SITE}/${lang === "th" ? "" : `${lang}/`}${SHORT_URL.has(page) ? page : fileOf(page)}`;
const absolute = (path) => `${SITE}/${encodeURI(path)}`;

async function write(path, text) {
  const target = join(ROOT, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(
    target,
    `${text
      .replace(/[ \t]+$/gm, "")
      .replace(/\n{2,}(?=\s*<)/g, "\n")
      .trim()}\n`,
  );
}

async function organization(lang) {
  const read = reader(lang);
  const names = await Promise.all(LANGS.map(async (l) => parse(await reader(l)("site.md")).meta));
  const site = names[LANGS.indexOf(lang)];
  const contact = parseContact(parse(await read("sections/contact-channels.md")).body);
  const people = parsePeople(parse(await read("sections/committee.md")).body);
  const about = parse(await read("about.md")).meta;
  return { site, names, contact, people, about };
}

function structuredData({ page, lang, view, org }) {
  const url = address(page, lang);
  const orgId = `${SITE}/#organization`;
  const siteId = `${SITE}/#website`;
  const alternate = [...new Set(org.names.flatMap(({ name, short }) => [name, short]))].filter(
    (name) => name !== org.site.name,
  );
  const graph = [
    {
      "@type": "NGO",
      "@id": orgId,
      name: org.site.name,
      alternateName: alternate,
      url: `${SITE}/`,
      description: org.about.lead,
      logo: absolute(org.site.logo),
      image: absolute(`img/og-${lang}.png`),
      email: org.contact.email,
      telephone: org.contact.telephone,
      address: { "@type": "PostalAddress", streetAddress: org.contact.address, addressCountry: "TH" },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: org.contact.email,
        telephone: org.contact.telephone,
        availableLanguage: LANGS,
      },
      member: org.people.map(({ name, role, image }) => ({
        "@type": "Person",
        name,
        jobTitle: role,
        image: absolute(image),
      })),
    },
    {
      "@type": "WebSite",
      "@id": siteId,
      url: `${SITE}/`,
      name: org.site.name,
      alternateName: alternate,
      inLanguage: LANGS,
      publisher: { "@id": orgId },
    },
    {
      "@type": PAGE_TYPE[page] || "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: view.title,
      description: view.description,
      inLanguage: lang,
      isPartOf: { "@id": siteId },
      about: { "@id": orgId },
    },
  ];
  if (view.meta.event_start) {
    graph.push({
      "@type": "SportsEvent",
      name: view.meta.title,
      description: view.description,
      url,
      startDate: view.meta.event_start,
      endDate: view.meta.event_end,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: {
        "@type": "Place",
        name: view.meta.event_place,
        address: { "@type": "PostalAddress", addressCountry: "TH" },
      },
      image: absolute("img/logo-droidcup.jpg"),
      organizer: { "@id": orgId },
    });
  }
  if (page !== "home") {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: org.site.name, item: address("home", lang) },
        { "@type": "ListItem", position: 2, name: view.meta.title, item: url },
      ],
    });
  }
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

function documentHtml({ page, lang, view, org }) {
  const base = lang === "th" ? "" : "../";
  const url = address(page, lang);
  const other = LANGS.find((l) => l !== lang);
  const image = absolute(`img/og-${lang}.png`);
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(view.title)}</title>
<meta name="description" content="${esc(view.description)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="${url}">
${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${address(page, l)}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${address(page, "th")}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(org.site.name)}">
<meta property="og:title" content="${esc(view.title)}">
<meta property="og:description" content="${esc(view.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(org.site.name)}">
<meta property="og:locale" content="${OG_LOCALE[lang]}">
<meta property="og:locale:alternate" content="${OG_LOCALE[other]}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}img/apple-touch-icon.png">
<link rel="preload" href="${base}css/fonts/anuphan-${lang === "th" ? "thai" : "latin"}-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}css/style.css">
<script type="application/ld+json">${structuredData({ page, lang, view, org })}</script>
</head>
<body data-page="${page}" data-base="${base}">
<a class="skip" href="#main">${esc(org.site.skip_label)}</a>
<header class="top">${view.header}</header>
<main id="main">${view.main}</main>
<footer class="foot">${view.footer}</footer>
<script src="${base}js/shapes.js"></script>
<script src="${base}js/app.js"></script>
</body>
</html>`;
}

/* รวมหน้าและส่วนย่อยเป็น Markdown ก้อนเดียว สำหรับ llms-full.txt */
async function flatten(path, lang, level = 1) {
  const { meta, body } = parse(await reader(lang)(path));
  const itemHeading = `${"#".repeat(level + 1)} `;
  const out = [`${"#".repeat(level)} ${meta.title}`];
  if (meta.lead) out.push(meta.lead);
  let text = [];
  const flush = () => {
    const block = text
      .join("\n")
      .replace(/^### /gm, itemHeading)
      .replace(/!\[.*?\]\(.+?\)\n*/g, "")
      .replace(/\]\(([\w-]+)\.md(#.*?)?\)/g, (_, name, hash = "") => `](${address(name, lang)}${hash})`)
      .trim();
    if (block) out.push(block);
    text = [];
  };
  for (const line of body.split("\n")) {
    const embed = line.match(EMBED);
    if (!embed) {
      text.push(line);
      continue;
    }
    flush();
    out.push(await flatten(embed[1], lang, level + 1));
  }
  flush();
  return out.join("\n\n");
}

const sitemap = [];
const summary = {};
for (const lang of LANGS) {
  const org = await organization(lang);
  summary[lang] = { org, pages: [] };
  for (const page of PAGES) {
    const view = await renderPage({ page, lang, read: reader(lang) });
    await write(
      `${lang === "th" ? "" : `${lang}/`}${fileOf(page) || "index.html"}`,
      documentHtml({ page, lang, view, org }),
    );
    summary[lang].pages.push(`- [${view.meta.title}](${address(page, lang)}): ${view.description}`);
    sitemap.push(`<url>
<loc>${address(page, lang)}</loc>
${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${address(page, l)}"/>`).join("\n")}
<xhtml:link rel="alternate" hreflang="x-default" href="${address(page, "th")}"/>
</url>`);
  }
}

await write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap.join("\n")}
</urlset>`,
);

await write(
  "robots.txt",
  `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml`,
);

const { th, en } = summary;
const intro = `# ${th.org.site.name} (${th.org.site.short}) / ${en.org.site.name} (${en.org.site.short})

> ${th.org.about.lead}
>
> ${en.org.about.lead}

- Website: ${SITE}/
- Email: ${th.org.contact.email}
- Telephone: ${th.org.contact.telephone}
- ที่ตั้งสำนักงาน: ${th.org.contact.address}
- Office: ${en.org.contact.address}`;

await write(
  "llms.txt",
  `${intro}

## หน้าเว็บภาษาไทย

${th.pages.join("\n")}

## English pages

${en.pages.join("\n")}

## Optional

- [Full text of every page](${SITE}/llms-full.txt)`,
);

const full = [];
for (const lang of LANGS)
  for (const page of PAGES) full.push(`${await flatten(`${page}.md`, lang, 2)}\n\nURL: ${address(page, lang)}`);
await write("llms-full.txt", `${intro}\n\n${full.join("\n\n---\n\n")}`);

await write(
  "404.html",
  `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ไม่พบหน้านี้ | ${esc(th.org.site.title_suffix)}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/style.css">
</head>
<body>
<main class="wrap msg">
<h1>ไม่พบหน้านี้</h1>
<p>หน้าที่เปิดอาจถูกย้ายหรือพิมพ์ที่อยู่ไม่ถูกต้อง</p>
<p lang="en">This page could not be found.</p>
<p><strong><a href="/">กลับหน้าแรก</a></strong> <a href="/en/" lang="en">Go to the English home page</a></p>
</main>
</body>
</html>`,
);

console.log(`สร้างแล้ว ${sitemap.length} หน้า สำหรับ ${SITE}`);
