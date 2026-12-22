/* Proje dizini: satıra tıklanınca ayrıntı açılır; fareyle üzerine gelince
   imlecin yanında projenin çizim kapağı belirir. */
(function () {
    "use strict";

    const rows = Array.from(document.querySelectorAll(".index .row"));
    if (!rows.length) {
        return;
    }

    /* ---------- Aç / kapat ---------- */

    function setOpen(row, open) {
        const head = row.querySelector(".row-head");
        const body = row.querySelector(".row-body");
        row.classList.toggle("is-open", open);
        head.setAttribute("aria-expanded", String(open));
        // Kapalı ayrıntıdaki bağlantıya klavyeyle ulaşılmasın.
        body.inert = !open;
    }

    rows.forEach((row) => {
        const body = row.querySelector(".row-body");
        // Betik çalışmazsa ayrıntılar HTML'deki "hidden" ile kapalı kalırdı;
        // betik çalışınca açma/kapama animasyonu için "inert" kullanılır.
        body.hidden = false;
        setOpen(row, false);

        row.querySelector(".row-head").addEventListener("click", () => {
            const willOpen = !row.classList.contains("is-open");
            // Aynı anda tek proje açık kalır.
            rows.forEach((r) => r !== row && setOpen(r, false));
            setOpen(row, willOpen);
        });
    });

    /* ---------- İmleci izleyen önizleme ---------- */

    const preview = document.querySelector(".index-preview");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!preview || !finePointer) {
        return;
    }

    let current = null;
    let frame = 0;

    function showPreview(row) {
        if (current === row) {
            return;
        }
        current = row;
        // Çizim kapak satırdaki şablonda durur; şablonu olmayan satır kendi kapağını kullanır.
        const cover = row.querySelector(".row-cover");
        const art = row.querySelector(".row-art");
        preview.innerHTML = "";
        if (cover) {
            preview.appendChild(cover.content.cloneNode(true));
        } else if (art) {
            const copy = art.cloneNode(true);
            copy.classList.remove("row-art");
            preview.appendChild(copy);
        }
        preview.classList.add("is-visible");
    }

    function hidePreview() {
        current = null;
        preview.classList.remove("is-visible");
    }

    rows.forEach((row) => {
        const head = row.querySelector(".row-head");
        head.addEventListener("pointerenter", () => {
            // Açık satırda ekran görüntüsü zaten görünüyor; önizleme gerekmez.
            if (!row.classList.contains("is-open")) {
                showPreview(row);
            }
        });
        head.addEventListener("pointerleave", hidePreview);
        head.addEventListener("click", hidePreview);
        head.addEventListener("pointermove", (e) => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                preview.style.setProperty("--px", e.clientX + 24 + "px");
                preview.style.setProperty("--py", e.clientY - preview.offsetHeight / 2 + "px");
            });
        });
    });

    window.addEventListener("scroll", hidePreview, { passive: true });
})();
