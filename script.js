const $ = (id) => document.getElementById(id),
  all = (s) => [...document.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- Top bar: turns light over light sections, and opens as a full screen menu on phones
const nav = $("nav"),
  menuButton = $("menuButton"),
  dark = all(".dark");
const menu = (open) => {
  nav.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", open);
  document.body.style.overflow = open ? "hidden" : "";
};
menuButton.addEventListener("click", () => menu(!nav.classList.contains("open")));
all("#menu a").forEach((a) => a.addEventListener("click", () => menu(false)));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    menu(false);
    menuButton.focus();
  }
});
matchMedia("(min-width: 761px)").addEventListener("change", () => menu(false));

// ---------- The curved wall. Cards sit on the inside of a large circle that turns slowly.
const view = $("ringView"),
  ring = $("ring"),
  cards = [...ring.children];
let radius = 1,
  angle = 0,
  speed = 0,
  held = null,
  seen = true,
  running = !calm,
  places = [];
function build() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16,
    h = clamp(view.clientHeight * 0.78, 96, 520 * rem),
    gap = h * 0.075,
    sizes = cards.map((c) => {
      const i = c.querySelector("img");
      return clamp(i.getAttribute("width") / i.getAttribute("height"), 0.56, 1.25) * h;
    });
  const total = sizes.reduce((a, b) => a + b + gap, 0);
  radius = total / (Math.PI * 2);
  let at = 0;
  places = cards.map((c, i) => {
    const w = sizes[i],
      a = ((at + w / 2) / total) * 360;
    at += w + gap;
    c.style.cssText = `width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;transform:rotateY(${-a}deg) translateZ(${-radius}px)`;
    return a;
  });
  turn();
}
function turn() {
  ring.style.transform = `translateZ(${radius}px) rotateY(${angle}deg)`;
  // Cards behind the viewer are hidden, so the browser has less to draw
  places.forEach((a, i) => {
    const d = Math.abs(((((a - angle + 540) % 360) + 360) % 360) - 180),
      v = d < 58 ? "" : "hidden";
    if (cards[i].style.visibility !== v) cards[i].style.visibility = v;
  });
}
let last = 0;
function spin(now) {
  if (!seen || (!running && !held && Math.abs(speed) < 0.002)) {
    last = 0;
    going = false;
    return;
  }
  const dt = last ? Math.min(50, now - last) : 16;
  last = now;
  if (!held) {
    const rest = running ? 0.0034 : 0;
    speed += (rest - speed) * Math.min(1, dt / 500);
    angle += speed * dt;
  }
  turn();
  requestAnimationFrame(spin);
}
let going = false;
const go = () => {
  if (!going) {
    going = true;
    requestAnimationFrame(spin);
  }
};
view.addEventListener("pointerdown", (e) => {
  held = { x: e.clientX, t: e.timeStamp };
  speed = 0;
  view.setPointerCapture(e.pointerId);
  view.classList.add("held");
  go();
});
view.addEventListener("pointermove", (e) => {
  if (!held) return;
  const d = ((e.clientX - held.x) / radius) * 57.3;
  angle -= d;
  speed = clamp(-d / Math.max(8, e.timeStamp - held.t), -0.12, 0.12);
  held = { x: e.clientX, t: e.timeStamp };
});
["pointerup", "pointercancel"].forEach((n) =>
  view.addEventListener(n, () => {
    held = null;
    view.classList.remove("held");
    go();
  }),
);
const stop = $("ringStop"),
  label = () => {
    stop.classList.toggle("off", !running);
    stop.setAttribute("aria-label", running ? "Pause the moving pictures" : "Play the moving pictures");
  };
stop.addEventListener("click", () => {
  running = !running;
  if (!running) speed = 0;
  label();
  go();
});
new ResizeObserver(build).observe(view);
new IntersectionObserver(([e]) => {
  seen = e.isIntersecting;
  go();
}).observe(view);
label();
build();
go();

// ---------- Magazine: turns as you scroll or drag, and changes cover
const stage = $("stage"),
  book = $("book"),
  mag = document.querySelector(".mag");
let extra = 0,
  grab = null;
all("input[name=cover]").forEach((r) =>
  r.addEventListener("change", () => {
    all(".cover").forEach((c, i) => c.toggleAttribute("data-on", i === +r.value));
    mag.style.setProperty("--glow", r.dataset.glow);
    $("finishName").textContent = r.dataset.label;
  }),
);
const pose = (k) => {
  const y = clamp(-46 + k * 62 + extra, -62, 62);
  book.style.setProperty("--ry", `${y}deg`);
  book.style.setProperty("--sx", `${clamp(50 + y * 1.3, 0, 100)}%`);
};
stage.addEventListener("pointerdown", (e) => {
  grab = e.clientX;
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener("pointermove", (e) => {
  if (grab == null) return;
  extra = clamp(extra + (e.clientX - grab) * 0.35, -60, 60);
  grab = e.clientX;
  scroll();
});
["pointerup", "pointercancel"].forEach((n) =>
  stage.addEventListener(n, () => {
    grab = null;
  }),
);

// ---------- Everything that follows the scroll position
const speak = $("speak"),
  words = [...speak.children],
  papers = document.querySelector(".papers");
if (!calm) speak.classList.add("live");
function scroll() {
  const H = innerHeight,
    r = speak.getBoundingClientRect();
  if (!calm) {
    const n = clamp((H * 0.84 - r.top) / (r.height + H * 0.3), 0, 1) * words.length;
    words.forEach((w, i) => w.classList.toggle("lit", i < n));
  }
  nav.classList.toggle(
    "light",
    !dark.some((d) => {
      const q = d.getBoundingClientRect();
      return q.top < 26 && q.bottom > 26;
    }),
  );
  const b = stage.getBoundingClientRect();
  if (b.top < H && b.bottom > 0) pose(calm ? 0.35 : clamp((H - b.top) / (H + b.height), 0, 1));
  if (!calm) {
    const p = papers.getBoundingClientRect();
    if (p.top < H && p.bottom > 0) {
      const k = (H - p.top) / (H + p.height) - 0.5;
      papers.style.setProperty("--a", `${k * -90}px`);
      papers.style.setProperty("--b", `${k * 60}px`);
    }
  }
}
let ask = false;
const later = () => {
  if (!ask) {
    ask = true;
    requestAnimationFrame(() => {
      ask = false;
      scroll();
    });
  }
};
addEventListener("scroll", later, { passive: true });
addEventListener("resize", later);
pose(0.35);
scroll();

// ---------- Sections below the first screen arrive softly
if (!calm && "IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (l) =>
      l.forEach((e) => {
        if (e.isIntersecting) {
          io.unobserve(e.target);
          e.target.classList.add("come");
          e.target.classList.remove("wait");
        }
      }),
    { rootMargin: "0px 0px -6% 0px" },
  );
  all(".up").forEach((el) => {
    if (el.getBoundingClientRect().top > innerHeight) {
      el.classList.add("wait");
      io.observe(el);
    }
  });
}

// ---------- Social strip
const strip = $("strip"),
  prev = $("prev"),
  next = $("next"),
  step = () => strip.children[1].offsetLeft - strip.children[0].offsetLeft,
  ends = () => {
    prev.disabled = strip.scrollLeft < 8;
    next.disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 8;
  };
prev.addEventListener("click", () => strip.scrollBy({ left: -step(), behavior: calm ? "auto" : "smooth" }));
next.addEventListener("click", () => strip.scrollBy({ left: step(), behavior: calm ? "auto" : "smooth" }));
strip.addEventListener("scroll", ends, { passive: true });
new ResizeObserver(ends).observe(strip);
ends();

// ---------- All projects: filters, show more, and the large view
const wall = $("wall"),
  items = [...wall.children],
  showAll = $("showAll"),
  viewer = $("viewer");
let kind = "all",
  full = false,
  at = 0;
const list = () => items.filter((i) => kind === "all" || i.dataset.kind === kind);
function sort() {
  const l = list(),
    few = matchMedia("(max-width: 760px)").matches ? 8 : 12,
    cut = kind === "all" && !full;
  items.forEach((i) => {
    i.hidden = true;
  });
  l.slice(0, cut ? few : undefined).forEach((i) => {
    i.hidden = false;
  });
  showAll.parentElement.hidden = !cut;
}
all("[data-filter]").forEach((b) =>
  b.addEventListener("click", () => {
    kind = b.dataset.filter;
    all("[data-filter]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    sort();
  }),
);
showAll.addEventListener("click", () => {
  full = true;
  const first = items.findIndex((i) => i.hidden);
  sort();
  items[first]?.querySelector("button").focus({ preventScroll: true });
});
function show(n) {
  const l = list();
  at = (n + l.length) % l.length;
  const d = l[at].querySelector("button").dataset,
    pic = $("viewPic");
  pic.src = d.full;
  pic.width = d.w;
  pic.height = d.h;
  pic.alt = l[at].querySelector("img").alt;
  $("viewTitle").textContent = d.title;
  $("viewLabel").textContent = d.label;
}
items.forEach((i) =>
  i.querySelector("button").addEventListener("click", () => {
    show(list().indexOf(i));
    viewer.showModal();
    document.documentElement.style.overflow = "hidden";
  }),
);
viewer.addEventListener("click", (e) => {
  const s = e.target.closest("[data-step]");
  if (s) show(at + +s.dataset.step);
  else if (e.target.closest("[data-close]") || e.target.matches(".view-pic")) viewer.close();
});
viewer.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") show(at + 1);
  if (e.key === "ArrowLeft") show(at - 1);
});
viewer.addEventListener("close", () => {
  document.documentElement.style.overflow = "";
});
sort();

// ---------- Contact: opens the visitor's own email app with the message filled in
const form = $("form"),
  note = $("formNote");
form.addEventListener("input", (e) => e.target.removeAttribute("aria-invalid"));
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const v = (n) => form.elements[n].value.trim(),
    wrong = ["name", "email", "message"].filter((n) => (n === "email" ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v(n)) : !v(n)));
  ["name", "email", "message"].forEach((n) => form.elements[n].toggleAttribute("aria-invalid", false));
  note.classList.toggle("bad", wrong.length > 0);
  if (wrong.length) {
    wrong.forEach((n) => form.elements[n].setAttribute("aria-invalid", "true"));
    note.textContent = "Please add your name, a valid email and a message.";
    form.elements[wrong[0]].focus();
    return;
  }
  const to = form.dataset.email;
  note.textContent = `Opening your email app. If nothing opens, email me at ${to}.`;
  location.href = `mailto:${to}?subject=${encodeURIComponent(v("subject") || `Portfolio enquiry from ${v("name")}`)}&body=${encodeURIComponent(`${v("message")}\n\n${v("name")}\n${v("email")}`)}`;
});
