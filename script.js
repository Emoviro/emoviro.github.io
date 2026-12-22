(function () {
    "use strict";

    const root = document.documentElement;

    // localStorage gizli sekmede ya da kısıtlı ortamlarda hata verebilir; site yine de çalışmalı.
    const store = {
        get(key) {
            try {
                return localStorage.getItem(key);
            } catch (error) {
                return null;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(key, value);
            } catch (error) {
                /* Tercih kaydedilemedi; oturum boyunca yine de geçerli. */
            }
        }
    };

    /* ---------- Dil ----------
       Türkçe metin HTML'in kendisinde durur. İngilizcesi data-en (düz metin),
       data-en-html (içinde bağlantı olan metin), data-en-label (aria-label) ve
       data-en-alt (görsel açıklaması) özniteliklerinde tutulur. Betik çalışmazsa sayfa Türkçe olarak eksiksiz görünür. */

    const texts = Array.from(document.querySelectorAll("[data-en]"), (el) => ({
        el,
        tr: el.textContent,
        en: el.getAttribute("data-en")
    }));

    const htmls = Array.from(document.querySelectorAll("[data-en-html]"), (el) => ({
        el,
        tr: el.innerHTML,
        en: el.getAttribute("data-en-html")
    }));

    const labels = Array.from(document.querySelectorAll("[data-en-label]"), (el) => ({
        el,
        tr: el.getAttribute("aria-label"),
        en: el.getAttribute("data-en-label")
    }));

    const alts = Array.from(document.querySelectorAll("[data-en-alt]"), (el) => ({
        el,
        tr: el.getAttribute("alt"),
        en: el.getAttribute("data-en-alt")
    }));

    const langButtons = document.querySelectorAll(".lang-btn");
    const themeToggle = document.getElementById("themeToggle");

    // Düğme, tıklanınca ne olacağını söyler.
    const themeLabels = {
        tr: { light: "Koyu tema", dark: "Açık tema" },
        en: { light: "Dark theme", dark: "Light theme" }
    };

    function currentLang() {
        return root.lang === "en" ? "en" : "tr";
    }

    function currentTheme() {
        return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    }

    function updateThemeLabel() {
        if (themeToggle) {
            themeToggle.textContent = themeLabels[currentLang()][currentTheme()];
        }
    }

    function applyLanguage(lang) {
        root.lang = lang;

        texts.forEach((item) => {
            item.el.textContent = item[lang];
        });

        htmls.forEach((item) => {
            item.el.innerHTML = item[lang];
        });

        labels.forEach((item) => {
            item.el.setAttribute("aria-label", item[lang]);
        });

        alts.forEach((item) => {
            item.el.setAttribute("alt", item[lang]);
        });

        langButtons.forEach((btn) => {
            btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
        });

        updateThemeLabel();
    }

    function initialLang() {
        const saved = store.get("lang");
        if (saved === "tr" || saved === "en") {
            return saved;
        }

        // İlk ziyarette tarayıcının diline bakılır: Türkçe değilse İngilizce açılır.
        const browserLang = (navigator.language || "tr").toLowerCase();
        return browserLang.startsWith("tr") ? "tr" : "en";
    }

    langButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const lang = btn.dataset.lang === "en" ? "en" : "tr";
            if (lang !== currentLang()) {
                applyLanguage(lang);
            }
            store.set("lang", lang);
        });
    });

    /* ---------- Tema ---------- */

    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            const next = currentTheme() === "dark" ? "light" : "dark";
            root.setAttribute("data-theme", next);
            store.set("theme", next);
            updateThemeLabel();
        });
    }

    // Ziyaretçi düğmeyle tema seçmediği sürece site, sistem teması değiştiğinde ona uyar.
    const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (darkQuery && darkQuery.addEventListener) {
        darkQuery.addEventListener("change", (event) => {
            const saved = store.get("theme");
            if (saved === "light" || saved === "dark") {
                return;
            }
            root.setAttribute("data-theme", event.matches ? "dark" : "light");
            updateThemeLabel();
        });
    }

    applyLanguage(initialLang());
})();
