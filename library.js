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
