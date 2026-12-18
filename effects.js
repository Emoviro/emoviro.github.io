/* Sayfa efektleri. Dil ve tema script.js'te. Hareket azaltma tercihine uyar. */
(function () {
    "use strict";

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    /* Kaydırınca belirme */
    const reveals = document.querySelectorAll(".reveal");
    if (reduce || !("IntersectionObserver" in window)) {
        reveals.forEach((el) => el.classList.add("in"));
    } else {
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("in");
                        io.unobserve(entry.target);
                    }
                });
            },
            { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
        );
        reveals.forEach((el, i) => {
            el.style.transitionDelay = (i % 3) * 80 + "ms";
            io.observe(el);
        });
    }

    if (reduce) {
        return;
    }

    if (!finePointer) {
        return;
    }

    /* Derinlik: fare konumu açılıştaki isim ve süzülen ifadelere aktarılır. */
    const scene = document.querySelector("[data-depth-scene]");
    const hero = document.querySelector(".hero");
    if (scene && hero) {
        let frame = 0;
        hero.addEventListener("pointermove", (e) => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const r = hero.getBoundingClientRect();
                const px = ((e.clientX - r.left) / r.width) * 2 - 1;
                const py = ((e.clientY - r.top) / r.height) * 2 - 1;
                scene.style.setProperty("--px", px.toFixed(3));
                scene.style.setProperty("--py", py.toFixed(3));
            });
        });
        hero.addEventListener("pointerleave", () => {
            scene.style.setProperty("--px", "0");
            scene.style.setProperty("--py", "0");
        });
    }

    /* İmleci izleyen ışık: açılış ve iletişim */
    document.querySelectorAll(".hero, .contact").forEach((panel) => {
        const glow = panel.querySelector(".hero-glow");
        if (!glow) {
            return;
        }
        panel.addEventListener("pointermove", (e) => {
            const r = panel.getBoundingClientRect();
            glow.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
            glow.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
            glow.style.opacity = "0.8";
        });
        panel.addEventListener("pointerleave", () => {
            glow.style.opacity = "";
        });
    });
})();
