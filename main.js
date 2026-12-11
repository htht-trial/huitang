(() => {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
    const ease = x => x * x * (3 - 2 * x);

    /* ---------- index menu + keyboard ---------- */
    const menu = $("#menu"), btn = $("#menu-btn"), help = $(".help");
    const setMenu = open => {
        menu.classList.toggle("open", open);
        document.body.classList.toggle("menu-open", open);
        btn.setAttribute("aria-expanded", open);
        btn.textContent = open ? "Close" : "Index";
        if (open) $("a", menu).focus({ preventScroll: true });
    };
    btn.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
    $$("a", menu).forEach(a => a.addEventListener("click", () => setMenu(false)));
    addEventListener("keydown", e => {
        if (e.metaKey || e.ctrlKey || e.target.closest("input, textarea")) return;
        const open = menu.classList.contains("open"), links = $$("a", menu);
        if (e.key === "Escape") { setMenu(false); help.hidden = true; }
        else if (e.key === "i" || e.key === "I") setMenu(!open);
        else if (e.key === "?") help.hidden = !help.hidden;
        else if (open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            const i = links.indexOf(document.activeElement), d = e.key === "ArrowDown" ? 1 : -1;
            links[(i + d + links.length) % links.length].focus();
        }
    });

    /* ---------- time of day in the header ---------- */
    const clock = $(".clock");
    if (clock) {
        const tick = () => {
            const d = new Date(), h = d.getHours();
            const label = h < 5 ? "After dark" : h < 8 ? "First light" : h < 12 ? "Morning" : h < 16 ? "Afternoon" : h < 19 ? "Golden hour" : "After dark";
            clock.textContent = String(h).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + "  " + label;
        };
        tick(); setInterval(tick, 30000);
    }

    /* ---------- small things ---------- */
    const year = $("#year"); if (year) year.textContent = new Date().getFullYear();
    const copy = $("#copy");
    if (copy) copy.addEventListener("click", () => {
        navigator.clipboard?.writeText($("#email").textContent).then(() => {
            copy.textContent = "Copied"; setTimeout(() => (copy.textContent = "Copy"), 1600);
        });
    });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15 });
    $$(".reveal").forEach(el => io.observe(el));

    /* ---------- project page: scroll-through steps ---------- */
    const steps = $$(".step");
    if (steps.length) {
        const imgs = $$(".stage img"), count = $(".count");
        const so = new IntersectionObserver(es => es.forEach(e => {
            if (!e.isIntersecting) return;
            const i = steps.indexOf(e.target);
            steps.forEach((s, k) => s.classList.toggle("on", k === i));
            imgs.forEach((m, k) => m.classList.toggle("on", k === i));
            count.textContent = "0" + (i + 1) + " / 0" + steps.length;
        }), { rootMargin: "-45% 0px -45% 0px" });
        steps.forEach(s => so.observe(s));
    }

    /* ---------- header on other pages ---------- */
    const header = $(".site-header"), intro = $(".intro");
    if (!intro) {
        const onScroll = () => header.classList.toggle("scrolled", scrollY > 40);
        onScroll(); addEventListener("scroll", onScroll, { passive: true });
        return;
    }

    /* ---------- carousel: repeat the chips so it loops ---------- */
    const track = $(".track");
    if (track) track.innerHTML += track.innerHTML;

    /* ---------- THE LILY INTRO ---------- */
    const pin = $(".pin", intro), video = $("video", intro), copyEl = $(".copy", intro);
    const quote = $("#quote"), name = $("#name"), cue = $(".cue", intro), key = $(".key", intro);

    // measure where the project text starts so the Tangle image can stop just above it (see --k-h1 in the CSS)
    const projEl = $(".proj", intro);
    const measureProj = () => pin.style.setProperty("--proj-top", projEl.offsetTop + "px");
    measureProj(); addEventListener("resize", measureProj);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureProj);

    // EDIT THESE: the first line is your placeholder quote about architecture
    const QUOTES = ["A quote about architecture goes here.", "My name is...", "But you can call me..."];

    // TIMELINE (p = how far you have scrolled through the intro, 0 to 1). Change numbers here to retime things.
    const LILY = [[0, 0], [.06, .03], [.26, .5], [.46, .78], [.62, 1], [1, 1]]; // [scroll, how open the lily is]
    const T = {
        quote2: .26,          // "My name is..." types (lily half open)
        name: .285,           // full name blinks on
        quote3: .46,          // "But you can call me..." types
        vanish: .48,          // other words fade, only "Hui" stays
        imagesIn: [.5, .6],   // blurry images fade in
        focus: [.6, .68],     // images come into focus
        moveDown: [.14, .5],  // lily drifts down to make room (settled before the images start to appear, so they never touch it)
        // .68 to .8 is a pause: nothing changes, so "But you can call me..." and "Hui" can be read
        project: [.8, 1]      // Tangle grows into the first project and the page turns cream
    };
    const MOVE = 36; // how far the lily moves down, in % of screen height

    // split the name into words so most of them can vanish and leave "Hui"
    const full = name.textContent.trim();
    name.setAttribute("aria-label", full);
    name.innerHTML = (full.match(/\(?[^\s()]+\)?/g) || []).map((w, i) => {
        const m = w.match(/^(\()?(.+?)(\))?$/);   // brackets stay attached to their word
        const cls = m[2] === "Hui" ? "hui" : "";
        return `<span class="${cls}" style="--i:${i}" aria-hidden="true">${m[1] ? "<s>(</s>" : ""}${m[2]}${m[3] ? "<s>)</s>" : ""}</span>`;
    }).join("");

    // SCROLL GATES: if someone scrolls fast, the page stops at these points until the words have had time to be read.
    // at = scroll position (0 to 1, same scale as T above), wait = ms after the moment began, since = when that moment began.
    // Slow scrollers are never held (the time has already passed). Delete a line to remove a gate; make wait smaller for a shorter pause.
    let nameAt = 0, shortAt = 0;
    const GATES = [
        { at: .30, wait: 3200, since: () => nameAt },   // "My name is..." and the full name
        { at: .49, wait: 5200, since: () => shortAt }   // "But you can call me..." and "Hui" gliding up, before the images arrive
    ];
    const HOLD = reduce ? .4 : 1;  // shorter holds if the visitor prefers reduced motion
    const root = document.documentElement;
    let gate = 0, locked = false, lockUntil = 0, hint = -1, firstFrame = true;
    const unlock = () => { locked = false; root.classList.remove("gate"); };
    const release = () => { gate = GATES.length; hint = -1; unlock(); };       // menu links skip the gates
    const block = e => { if (locked) e.preventDefault(); };
    addEventListener("wheel", block, { passive: false });
    addEventListener("touchmove", block, { passive: false });
    addEventListener("keydown", e => {
        if (locked && !e.target.closest("button, a, input, textarea") && !menu.classList.contains("open") &&
            [" ", "PageDown", "PageUp", "End", "Home", "ArrowDown", "ArrowUp"].includes(e.key)) e.preventDefault();
    });
    $$("a", menu).forEach(a => a.addEventListener("click", release));

    // "Hui" stays put while the others fade, then glides to the top centre in one smooth move
    const hui = $(".hui", name), words = name.children;
    let isShort = false;
    const measureHui = () => {
        const sw = hui.querySelector("s") ? hui.querySelector("s").offsetWidth : 0; // ignore the fading bracket
        const cx = hui.offsetLeft + (hui.offsetWidth - sw) / 2;
        hui.style.setProperty("--hx", name.clientWidth / 2 - cx + "px");
        hui.style.setProperty("--hy", words[0].offsetTop - hui.offsetTop + "px");
    };
    const setShort = on => {
        if (on === isShort) return;
        isShort = on;
        if (on) shortAt = performance.now();
        if (on) measureHui();
        name.classList.toggle("short", on);
    };
    addEventListener("resize", () => { if (isShort) measureHui(); });

    // typing animation: erase quickly back to the shared start, then type steadily
    let typer = 0;
    const type = text => {
        clearInterval(typer);
        if (reduce) { quote.textContent = text; return; }
        typer = setInterval(() => {
            const cur = quote.textContent;
            if (cur && !text.startsWith(cur)) quote.textContent = cur.slice(0, Math.max(0, cur.length - 3));
            else if (cur.length < text.length) quote.textContent = text.slice(0, cur.length + 1);
            else clearInterval(typer);
        }, 60); // typing speed in ms per letter: raise to slow down, lower to speed up
    };
    quote.textContent = QUOTES[0];

    const range = (p, [a, b]) => ease(clamp((p - a) / (b - a)));
    const lilyAt = p => {
        for (let i = 1; i < LILY.length; i++) if (p <= LILY[i][0]) {
            const [a, b] = LILY[i - 1], [c, d] = LILY[i];
            return b + (d - b) * (p - a) / (c - a);
        }
        return 1;
    };

    let state = 0, nameOn = false, cream = null, cur = 0, ready = false;
    video.addEventListener("loadedmetadata", () => { ready = true; });
    if (video.readyState >= 1) ready = true;   // the video may have loaded before this script ran

    const frame = () => {
        const r = intro.getBoundingClientRect();
        const span = intro.offsetHeight - innerHeight;
        let p = r.top >= 0 ? 0 : clamp(-r.top / span);
        const inView = r.bottom > 0 && r.top < innerHeight;
        const now = performance.now();

        // gates: skip them on a reload mid-page or when jumping past; replay them back at the top
        if (firstFrame || !inView) while (gate < GATES.length && p >= GATES[gate].at) gate++;
        firstFrame = false;
        if (inView && p < .05 && !locked) { gate = 0; hint = -1; }
        const g = GATES[gate];
        let arriving = false;
        if (inView && g) {
            if (locked) p = g.at;                                  // hold the picture exactly at the gate
            else if (p >= g.at) { p = g.at; arriving = true; }     // scrolled to or past it: stop here
        }

        const isCream = p >= .9;              // header and carousel switch to the cream look
        if (isCream !== cream) {
            cream = isCream;
            document.body.classList.toggle("cream", isCream);
            header.classList.toggle("scrolled", isCream);
        }

        if (inView) {
            const s = p < T.quote2 ? 0 : p < T.quote3 ? 1 : 2;
            if (s !== state) { state = s; type(QUOTES[s]); }
            const on = p >= T.name;
            if (on !== nameOn) { nameOn = on; name.classList.toggle("on", on); if (on) nameAt = now; }
            setShort(p >= T.vanish);

            if (ready) {                       // the lily opens as you scroll
                cur += (lilyAt(p) * (video.duration - .05) - cur) * .14;
                if (Math.abs(video.currentTime - cur) > .02) video.currentTime = cur;
            }
            const vis = range(p, T.imagesIn), clear = range(p, T.focus), e = range(p, T.project);
            const st = pin.style;
            st.setProperty("--ly", MOVE * range(p, T.moveDown));
            st.setProperty("--vis", vis); st.setProperty("--e", e);
            st.setProperty("--b", (1 - clear) * 16 + "px"); st.setProperty("--br", .6 + .4 * clear);
            const fade = 1 - clamp((e - .1) / .35); // text and lily stay a little longer as Tangle grows
            // the words clear quickly so they are gone before the rising Tangle image reaches them; the lily stays a little longer
            copyEl.style.opacity = 1 - clamp(e / .2); video.style.opacity = fade; st.setProperty("--lf", fade);

            // lock / unlock the gate
            if (arriving) {
                const until = g.since() + g.wait * HOLD;
                if (now >= until) gate++;                          // they have already had time: let them through
                else { locked = true; lockUntil = until; root.classList.add("gate"); }
            }
            if (locked) {
                if (now >= lockUntil) { hint = GATES[gate].at; gate++; unlock(); }
                else {
                    const y = r.top + scrollY + GATES[gate].at * span;
                    if (Math.abs(scrollY - y) > 1) scrollTo({ top: y, behavior: "instant" });
                }
            }
            const hintOn = hint >= 0 && !locked && p >= hint && p < hint + .04;   // "Scroll" cue returns when a gate opens
            cue.style.opacity = Math.max(1 - clamp(p * 12), hintOn ? 1 : 0);
            key.classList.toggle("live", e > .95);
            key.tabIndex = e > .95 ? 0 : -1;
        }
        requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
})();

