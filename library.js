/* Kitaplık: raftaki kitaba tıklanınca okuyucu açılır.
   <dialog> Esc ile kapanır ve odağı içinde tutar; kapanınca odak tıklanan kitaba döner. */
(function () {
    "use strict";

    const reader = document.querySelector(".reader");
    const books = Array.from(document.querySelectorAll(".book"));
    if (!reader || !books.length || typeof reader.showModal !== "function") {
        return;
    }

    const spreads = Array.from(reader.querySelectorAll(".spread"));
    const count = reader.querySelector(".reader-count");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let current = 0;
    let opener = null;

    function titleOf(spread) {
        const title = spread.querySelector(".page-title");
        return title ? title.textContent.trim() : "";
    }

    function show(index, how) {
        current = (index + spreads.length) % spreads.length;
        spreads.forEach((spread, i) => {
            spread.hidden = i !== current;
            spread.classList.remove("opening", "turning");
        });

        const spread = spreads[current];
        if (!reduce) {
            // Sınıfı yeniden eklemeden önce bir kare beklenir ki animasyon baştan oynasın.
            void spread.offsetWidth;
            spread.classList.add(how === "turn" ? "turning" : "opening");
        }
        count.textContent = (current + 1) + " / " + spreads.length;
        reader.setAttribute("aria-label", titleOf(spread));
    }

    books.forEach((book) => {
        book.addEventListener("click", () => {
            opener = book;
            const index = spreads.findIndex((s) => s.dataset.book === book.dataset.book);
            reader.showModal();
            show(index, "open");
        });
    });

    reader.querySelectorAll(".reader-btn").forEach((btn) => {
        btn.addEventListener("click", () => show(current + Number(btn.dataset.step), "turn"));
    });

    reader.querySelector(".reader-close").addEventListener("click", () => reader.close());

    // Kitabın dışına (arka plana) tıklamak kapatır.
    reader.addEventListener("click", (e) => {
        if (e.target === reader) {
            reader.close();
        }
    });

    // Ok tuşlarıyla kitaplar arasında gezinme.
    reader.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
            show(current + 1, "turn");
        } else if (e.key === "ArrowLeft") {
            show(current - 1, "turn");
        }
    });

    reader.addEventListener("close", () => {
        if (opener) {
            opener.focus();
        }
    });
})();

/* Temalı kitaplıklar: genel görünümden bir kitaplığa yakınlaşma ve geri dönüş. */
(function () {
    "use strict";

    const library = document.querySelector(".library");
    const casesBox = library && library.querySelector(".cases");
    if (!library || !casesBox) {
        return;
    }

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cases = Array.from(casesBox.querySelectorAll(".case"));
    const views = Array.from(library.querySelectorAll(".case-view"));
    let openCase = null;

    function originOf(button) {
        const lib = library.getBoundingClientRect();
        const r = button.getBoundingClientRect();
        const x = ((r.left + r.width / 2 - lib.left) / lib.width) * 100;
        const y = ((r.top + r.height / 2 - lib.top) / lib.height) * 100;
        library.style.setProperty("--ox", x.toFixed(1) + "%");
        library.style.setProperty("--oy", y.toFixed(1) + "%");
    }

    function after(el, fn) {
        if (reduce) {
            fn();
            return;
        }
        el.addEventListener("animationend", fn, { once: true });
    }

    function open(button) {
        const view = views.find((v) => v.dataset.case === button.dataset.case);
        if (!view) {
            return;
        }
        openCase = button;
        originOf(button);
        button.setAttribute("aria-expanded", "true");
        library.classList.add("zoom-in");

        after(casesBox, () => {
            library.classList.remove("zoom-in");
            casesBox.hidden = true;
            view.hidden = false;
            view.classList.remove("zoom-arrive");
            void view.offsetWidth;
            view.classList.add("zoom-arrive");
            const first = view.querySelector(".book");
            (first || view.querySelector(".case-back")).focus({ preventScroll: true });
        });
    }

    function close() {
        const view = views.find((v) => !v.hidden);
        if (!view) {
            return;
        }
        view.hidden = true;
        view.classList.remove("zoom-arrive");
        casesBox.hidden = false;
        casesBox.classList.remove("zoom-return");
        void casesBox.offsetWidth;
        casesBox.classList.add("zoom-return");
        if (openCase) {
            openCase.setAttribute("aria-expanded", "false");
            openCase.focus({ preventScroll: true });
        }
        openCase = null;
    }

    cases.forEach((button) => button.addEventListener("click", () => open(button)));
    library.querySelectorAll(".case-back").forEach((btn) => btn.addEventListener("click", close));

    // Yakın görünümdeyken Esc genel görünüme döner (kitap okuyucu açık değilse).
    document.addEventListener("keydown", (e) => {
        const reader = document.querySelector(".reader");
        if (e.key === "Escape" && openCase && !(reader && reader.open)) {
            close();
        }
    });
})();
