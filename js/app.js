/* เมนูมือถือ รูปแถบสีที่สลับอัตโนมัติ และการดูตัวอย่างสดบนเครื่อง */
(() => {
  const HOLD = 1200; /* ค้างแต่ละรูปไว้กี่มิลลิวินาทีหลังประกอบเสร็จ */
  const DURATION = 650;
  const STAGGER = 45;
  const STACK = Array.from({ length: 8 }, (_, i) => [60, 50 + i * 43, 340, 50 + i * 43]);
  const STORE_KEY = "shape";

  const { page, base } = document.body.dataset;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function setupMenu() {
    const button = document.querySelector(".menu");
    button.addEventListener("click", () => {
      button.setAttribute("aria-expanded", document.getElementById("nav").classList.toggle("open"));
    });
  }

  /* จำรูปล่าสุดไว้ เพื่อให้หน้าถัดไปเริ่มประกอบจากรูปนั้น */
  const lastShape = {
    get() {
      try {
        return sessionStorage.getItem(STORE_KEY);
      } catch {
        return null;
      }
    },
    set(name) {
      try {
        sessionStorage.setItem(STORE_KEY, name);
      } catch {
        /* เบราว์เซอร์ปิดการเก็บข้อมูล */
      }
    },
  };

  function drawLines(lines, points) {
    lines.forEach((line, i) => {
      const [x1, y1, x2, y2] = points[i];
      line.setAttribute("x1", x1);
      line.setAttribute("y1", y1);
      line.setAttribute("x2", x2 + 0.01);
      line.setAttribute("y2", y2);
    });
  }

  function assemble(lines, from, to, done) {
    const total = DURATION + STAGGER * (lines.length - 1);
    let start;
    function frame(now) {
      start ??= now;
      drawLines(
        lines,
        to.map((target, i) => {
          const progress = Math.min(1, Math.max(0, (now - start - i * STAGGER) / DURATION));
          const eased = 1 - (1 - progress) ** 3;
          return target.map((value, j) => from[i][j] + (value - from[i][j]) * eased);
        }),
      );
      if (now - start < total) requestAnimationFrame(frame);
      else done();
    }
    drawLines(lines, from);
    requestAnimationFrame(frame);
  }

  function setupFigure() {
    const holder = document.querySelector("[data-shapes]");
    if (!holder) return;
    const lines = [...holder.querySelectorAll("line")];
    const names = holder.dataset.shapes.split(" ").filter((name) => SHAPES[name]);
    if (!names.length || reducedMotion.matches) return;

    let index = 0;
    const next = () => {
      if (names.length < 2) return;
      setTimeout(() => {
        if (!holder.isConnected || reducedMotion.matches) return;
        const from = SHAPES[names[index]];
        index = (index + 1) % names.length;
        lastShape.set(names[index]);
        assemble(lines, from, SHAPES[names[index]], next);
      }, HOLD);
    };

    const previous = lastShape.get();
    lastShape.set(names[0]);
    if (previous === names[0]) next();
    else assemble(lines, SHAPES[previous] || STACK, SHAPES[names[0]], next);
  }

  /* บน localhost อ่าน .md ล่าสุดมาแสดงแทน จึงเห็นผลทันทีหลังแก้ไขโดยไม่ต้องสร้างหน้าใหม่ */
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname) && !location.search.includes("static");

  const loadScript = (src) =>
    new Promise((resolve, reject) => {
      const script = Object.assign(document.createElement("script"), { src, onload: resolve, onerror: reject });
      document.head.append(script);
    });

  async function previewLatest() {
    await loadScript(`${base}tools/marked.umd.js`);
    await loadScript(`${base}tools/render.js`);
    const { lang } = document.documentElement;
    const view = await TijdaRender.renderPage({
      page,
      lang,
      read: async (path) => {
        const response = await fetch(`${base}content/${lang}/${path}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`เปิดไฟล์ content/${lang}/${path} ไม่ได้`);
        return response.text();
      },
    });
    document.title = view.title;
    document.querySelector(".top").innerHTML = view.header;
    document.querySelector("main").innerHTML = view.main;
    document.querySelector(".foot").innerHTML = view.footer;
  }

  /* ลิงก์ที่ชี้มายังส่วนที่ซ่อนอยู่ เช่น droidcup#regional จะเปิดส่วนนั้นให้ */
  function openLinkedSection() {
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const fold = target && target.querySelector(":scope > details");
    if (!fold) return;
    fold.open = true;
    target.scrollIntoView();
  }

  async function start() {
    if (isLocal) {
      try {
        await previewLatest();
      } catch (error) {
        console.error("ดูตัวอย่างสดไม่ได้ จึงแสดงหน้าที่สร้างไว้ล่าสุด", error);
      }
    }
    setupMenu();
    setupFigure();
    openLinkedSection();
    addEventListener("hashchange", openLinkedSection);
    /* กดลิงก์เดิมซ้ำหลังซ่อนส่วนนั้นไปแล้ว ที่อยู่ไม่เปลี่ยนจึงต้องเปิดเอง */
    document.addEventListener("click", (event) => {
      if (event.target.closest('a[href^="#"]')) setTimeout(openLinkedSection);
    });
  }

  start();
})();
