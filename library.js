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
    // Gezinme yalnızca açılan kitabın bulunduğu kitaplığın kitapları arasında olur.
    let list = spreads;
    const navButtons = Array.from(reader.querySelectorAll(".reader-btn"));

    function titleOf(spread) {
        const title = spread.querySelector(".page-title");
        return title ? title.textContent.trim() : "";
    }

    function show(index, how) {
        current = (index + list.length) % list.length;
        const spread = list[current];
        spreads.forEach((s) => {
            s.hidden = s !== spread;
            s.classList.remove("opening", "turning");
        });

        if (!reduce) {
            // Sınıfı yeniden eklemeden önce bir kare beklenir ki animasyon baştan oynasın.
            void spread.offsetWidth;
            spread.classList.add(how === "turn" ? "turning" : "opening");
        }
        count.textContent = list.length > 1 ? (current + 1) + " / " + list.length : "";
        reader.setAttribute("aria-label", titleOf(spread));
    }

    books.forEach((book) => {
        book.addEventListener("click", () => {
            if (book.classList.contains("is-pulling")) {
                return;
            }
            opener = book;
            const shelfBooks = Array.from(book.closest(".shelf").querySelectorAll(".book"));
            list = shelfBooks
                .map((b) => spreads.find((s) => s.dataset.book === b.dataset.book))
                .filter(Boolean);
            navButtons.forEach((btn) => (btn.hidden = list.length < 2));
            const index = list.findIndex((s) => s.dataset.book === book.dataset.book);
            const openReader = () => {
                reader.showModal();
                show(index, "open");
            };
            if (reduce) {
                openReader();
                return;
            }
            // Önce kitap raftan çekilir, ardından okuyucu açılır.
            book.classList.add("is-pulling");
            setTimeout(openReader, 380);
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
        if (list.length < 2) {
            return;
        }
        if (e.key === "ArrowRight") {
            show(current + 1, "turn");
        } else if (e.key === "ArrowLeft") {
            show(current - 1, "turn");
        }
    });

    reader.addEventListener("close", () => {
        if (opener) {
            // Kitap rafa geri döner: animasyon sınıfı kaldırılır, geçişle yerine oturur.
            const book = opener;
            book.classList.remove("is-pulling");
            if (!reduce) {
                book.classList.add("is-returning");
                // animationend gelmezse (ör. sekme arka planda) sınıf yine de temizlenir.
                setTimeout(() => book.classList.remove("is-returning"), 600);
            }
            book.focus({ preventScroll: true });
        }
    });
})();

/* Temalı kitaplıklar: genel görünümden bir kitaplığa yakınlaşma ve geri dönüş.
   İki görünüm geçiş sırasında üst üste biner; sahnenin yüksekliği yumuşakça
   yeni görünümün yüksekliğine geçer, böylece alttaki sayfa zıplamaz. */
(function () {
    "use strict";

    const library = document.querySelector(".library");
    const stage = library && library.querySelector(".library-stage");
    const casesBox = stage && stage.querySelector(".cases");
    if (!stage || !casesBox) {
        return;
    }

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const DURATION = 700;
    const cases = Array.from(casesBox.querySelectorAll(".case"));
    const views = Array.from(stage.querySelectorAll(".case-view"));
    let openCase = null;
    let busy = false;

    function setOrigin(button) {
        const st = stage.getBoundingClientRect();
        const r = button.getBoundingClientRect();
        stage.style.setProperty("--ox", (((r.left + r.width / 2 - st.left) / st.width) * 100).toFixed(1) + "%");
        stage.style.setProperty("--oy", (((r.top + r.height / 2 - st.top) / st.height) * 100).toFixed(1) + "%");
    }

    // from: şu an görünen öğe, to: gelecek öğe.
    function swap(from, to, done) {
        if (reduce) {
            from.hidden = true;
            to.hidden = false;
            done();
            return;
        }
        busy = true;
        const startHeight = stage.offsetHeight;
        stage.style.height = startHeight + "px";
        stage.classList.add("is-switching");

        to.hidden = false;
        const endHeight = to.offsetHeight;

        from.classList.add("is-leaving");
        to.classList.add("is-entering");

        // Yükseklik değişimi bir sonraki karede başlar ki geçiş tetiklensin.
        requestAnimationFrame(() => {
            stage.style.height = endHeight + "px";
        });

        setTimeout(() => {
            from.hidden = true;
            from.classList.remove("is-leaving");
            to.classList.remove("is-entering");
            stage.classList.remove("is-switching");
            stage.style.height = "";
            busy = false;
            done();
        }, DURATION);
    }

    function open(button) {
        const view = views.find((v) => v.dataset.case === button.dataset.case);
        if (!view || busy) {
            return;
        }
        openCase = button;
        setOrigin(button);
        button.setAttribute("aria-expanded", "true");
        swap(casesBox, view, () => {
            // Odak geri düğmesine gider; kitaplar odakla öne çıkmış görünmesin.
            view.querySelector(".case-back").focus({ preventScroll: true });
        });
    }

    function close() {
        const view = views.find((v) => !v.hidden);
        if (!view || busy) {
            return;
        }
        const button = openCase;
        swap(view, casesBox, () => {
            if (button) {
                button.setAttribute("aria-expanded", "false");
                button.focus({ preventScroll: true });
            }
        });
        openCase = null;
    }

    cases.forEach((button) => button.addEventListener("click", () => open(button)));
    stage.querySelectorAll(".case-back").forEach((btn) => btn.addEventListener("click", close));

    // Yakın görünümdeyken Esc genel görünüme döner (kitap okuyucu açık değilse).
    document.addEventListener("keydown", (e) => {
        const reader = document.querySelector(".reader");
        if (e.key === "Escape" && openCase && !(reader && reader.open)) {
            close();
        }
    });
})();
