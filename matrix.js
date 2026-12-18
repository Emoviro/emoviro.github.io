/* Matrix'ten esinlenen iki küçük efekt, düşük dozda:
   1) Açılış kartında silik kod yağmuru (canvas).
   2) Başlıklar ve isim ekrana girerken harflerin kısa bir "çözülmesi".
   Karakterler Türkçe harfler, kod işaretleri ve kullanılan dillerin adları.
   Hareket azaltma açıksa hiçbiri çalışmaz. */
(function () {
    "use strict";

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    const GLYPHS = "çğıöşüÇĞİÖŞÜ{}[]();<>=+-*/&|!#01abcdefxyz".split("");
    const WORDS = ["Rust", "Go", "C#", "SQL", "x86", "fn", "dön", "eğer", "0x1F"];
    const pick = (list) => list[Math.floor(Math.random() * list.length)];

    /* ---------- 1) Kod yağmuru ---------- */

    const canvas = document.querySelector(".rain");
    const hero = document.querySelector(".hero");

    if (canvas && hero && canvas.getContext) {
        const ctx = canvas.getContext("2d");
        const FONT = 14;
        const STEP = 22; // sütun aralığı (px)
        const TRAIL = 14; // iz uzunluğu (karakter)
        const FPS = 18;
        let columns = [];
        let width = 0;
        let height = 0;
        let ratio = 1;
        let pointerX = -9999;
        let running = false;
        let last = 0;

        // Renkler CSS'ten okunur (--rain-head / --rain-tail); tema değişince yenilenir.
        const colors = { head: "190, 255, 220", tail: "62, 229, 143" };
        function readColors() {
            const css = getComputedStyle(document.documentElement);
            colors.head = css.getPropertyValue("--rain-head").trim() || colors.head;
            colors.tail = css.getPropertyValue("--rain-tail").trim() || colors.tail;
        }
        readColors();
        new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

        function makeColumn(x) {
            return {
                x,
                y: Math.random() * -40,
                speed: 0.25 + Math.random() * 0.45,
                chars: Array.from({ length: TRAIL }, () => pick(GLYPHS)),
                // Bazı sütunlar hiç akmaz: yağmur seyrek kalsın.
                active: Math.random() < 0.45
            };
        }

        function resize() {
            const r = hero.getBoundingClientRect();
            ratio = Math.min(window.devicePixelRatio || 1, 2);
            width = r.width;
            height = r.height;
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            ctx.font = FONT + "px 'JetBrains Mono', ui-monospace, monospace";
            ctx.textBaseline = "top";
            columns = [];
            for (let x = STEP / 2; x < width; x += STEP) {
                columns.push(makeColumn(x));
            }
        }

        function draw(now) {
            if (!running) {
                return;
            }
            requestAnimationFrame(draw);
            if (now - last < 1000 / FPS) {
                return;
            }
            last = now;

            ctx.clearRect(0, 0, width, height);
            const rows = Math.ceil(height / FONT) + TRAIL;

            columns.forEach((col) => {
                if (!col.active) {
                    if (Math.random() < 0.002) {
                        col.active = true;
                        col.y = -TRAIL;
                    }
                    return;
                }

                col.y += col.speed;
                if (col.y - TRAIL > rows) {
                    Object.assign(col, makeColumn(col.x), { active: Math.random() < 0.5, y: -TRAIL });
                }

                // Fareye yakın sütunlar seyrelir.
                const near = Math.max(0, 1 - Math.abs(col.x - pointerX) / 140);
                const fade = 1 - near * 0.85;

                if (Math.random() < 0.08) {
                    col.chars[Math.floor(Math.random() * TRAIL)] = pick(GLYPHS);
                }

                for (let i = 0; i < TRAIL; i++) {
                    const row = Math.floor(col.y) - i;
                    if (row < 0) {
                        continue;
                    }
                    const alpha = (i === 0 ? 0.55 : 0.28 * (1 - i / TRAIL)) * fade;
                    ctx.fillStyle = "rgba(" + (i === 0 ? colors.head : colors.tail) + "," + alpha + ")";
                    ctx.fillText(col.chars[i], col.x, row * FONT);
                }
            });

            // Ara sıra bir kelime belirip kaybolur.
            if (Math.random() < 0.02) {
                const col = pick(columns);
                if (col && col.active) {
                    const word = pick(WORDS);
                    for (let i = 0; i < word.length && i < TRAIL; i++) {
                        col.chars[TRAIL - 1 - i] = word[i];
                    }
                }
            }
        }

        function start() {
            if (!running) {
                running = true;
                requestAnimationFrame(draw);
            }
        }

        function stop() {
            running = false;
        }

        resize();
        let resizeTimer = 0;
        window.addEventListener("resize", () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(resize, 200);
        });

        hero.addEventListener("pointermove", (e) => {
            pointerX = e.clientX - hero.getBoundingClientRect().left;
        });
        hero.addEventListener("pointerleave", () => {
            pointerX = -9999;
        });

        // Kart ekrandayken ve sekme görünürken çalışır.
        let visible = true;
        if ("IntersectionObserver" in window) {
            new IntersectionObserver((entries) => {
                visible = entries[0].isIntersecting;
                visible && !document.hidden ? start() : stop();
            }).observe(hero);
        }
        document.addEventListener("visibilitychange", () => {
            visible && !document.hidden ? start() : stop();
        });
        start();
    }

    /* ---------- 2) Harf çözülmesi ---------- */

    const running = new Set();

    function scramble(node, duration) {
        const target = node.textContent;
        const start = performance.now();
        const job = { cancelled: false };
        running.add(job);

        function frame(now) {
            if (job.cancelled) {
                running.delete(job);
                return;
            }
            const t = Math.min((now - start) / duration, 1);
            const settled = Math.floor(t * target.length);
            let out = "";
            for (let i = 0; i < target.length; i++) {
                const ch = target[i];
                out += i < settled || ch === " " ? ch : pick(GLYPHS);
            }
            node.textContent = out;
            if (t < 1) {
                requestAnimationFrame(frame);
            } else {
                node.textContent = target;
                running.delete(job);
            }
        }
        requestAnimationFrame(frame);
        return job;
    }

    // Dil değişirse yarım kalan çözülmeler bırakılır; metni script.js yazar.
    document.querySelectorAll(".lang-btn").forEach((btn) => {
        btn.addEventListener("click", () => running.forEach((job) => (job.cancelled = true)), true);
    });

    // İsim: her kelimenin ilk metin düğümü çözülür (yıldız işareti olduğu gibi kalır).
    document.querySelectorAll(".hero-name .word").forEach((word, i) => {
        const textNode = Array.from(word.childNodes).find((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
        if (textNode) {
            setTimeout(() => scramble(textNode, 700), 250 + i * 150);
        }
    });

    // Bölüm etiketleri: ekrana ilk girdiklerinde bir kez.
    const tags = document.querySelectorAll(".tag");
    if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        io.unobserve(entry.target);
                        const textNode = Array.from(entry.target.childNodes).find((n) => n.nodeType === Node.TEXT_NODE);
                        if (textNode) {
                            scramble(textNode, 550);
                        }
                    }
                });
            },
            { threshold: 0.6 }
        );
        tags.forEach((tag) => io.observe(tag));
    }
})();
