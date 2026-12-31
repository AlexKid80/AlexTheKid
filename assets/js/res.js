(function () {
  "use strict";

  const brands = Object.freeze({
    colbeck: { name: "COLBECK", image: "colblogo.png", alt: "Colbeck Elevators", width: 840, height: 144 },
    peerless: { name: "PEERLESS", image: "plogo.png", alt: "Peerless Lifts", width: 500, height: 356 },
    donald: { name: "DONALD", image: "donald-lift.svg", alt: "Lift icon", width: 112, height: 112 },
    tera: { name: "TERAGROUP", image: "teragroup-logo.webp", alt: "Teragroup", width: 250, height: 70 }
  });

  const content = document.getElementById("client-page");
  const controls = document.getElementById("session-controls");
  const logoBox = document.getElementById("company-logo");
  const companyLogo = document.getElementById("company-image");
  const headerLogo = document.querySelector(".mark img");
  const toggle = document.getElementById("hot-toggle");
  const panel = document.getElementById("hot-panel");
  const close = document.getElementById("hot-close");
  const heading = document.getElementById("hot-panel-title");

  if (headerLogo.complete && !headerLogo.naturalWidth) headerLogo.remove();
  else headerLogo.addEventListener("error", () => headerLogo.remove(), { once: true });
  companyLogo.addEventListener("error", () => { logoBox.hidden = true; });
  document.getElementById("year").textContent = new Date().getFullYear();

  startClientGenerator(({ home, getAccessToken, clearAccessAndRedirect }) => {
    const id = home.slice(0, -5);
    const brand = Object.prototype.hasOwnProperty.call(brands, id) ? brands[id] : null;
    if (!brand || home !== id + ".html" || !getAccessToken()) {
      controls.hidden = true;
      return clearAccessAndRedirect();
    }

    document.documentElement.dataset.client = id;
    document.title = brand.name + " | AXL Resources";
    document.getElementById("welcome-title").textContent = "Welcome, " + brand.name;
    companyLogo.alt = brand.alt;
    companyLogo.width = brand.width;
    companyLogo.height = brand.height;
    companyLogo.src = "assets/images/" + brand.image;
    logoBox.hidden = false;
    controls.hidden = false;

    function requireSession(event) {
      if (getAccessToken()) return true;
      if (event) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      cancelRequest();
      controls.hidden = true;
      clearAccessAndRedirect();
      return false;
    }

    const api = "https://elevatorsbackend.onrender.com/clients/resources";
    const status = document.getElementById("hot-status");
    const list = document.getElementById("hot-documents");
    const retry = document.getElementById("notes-retry");
    let active = null;

    function cancelRequest() {
      if (active) active.abort();
      active = null;
    }

    function showFile(file) {
      const row = document.createElement("li");
      const info = document.createElement("div");
      info.className = "file-info";
      const title = document.createElement("strong");
      title.textContent = file.filename.slice(0, -4);
      const size = document.createElement("small");
      size.textContent = "PDF · " + (file.size_bytes >= 1048576
        ? (file.size_bytes / 1048576).toFixed(1) + " MB"
        : Math.ceil(file.size_bytes / 1024) + " KB");
      info.append(title, size);
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Download PDF";
      button.setAttribute("aria-label", "Download " + file.filename);
      button.addEventListener("click", () => requestNotes(file, button));
      const openButton = document.createElement("button");
      openButton.type = "button";
      openButton.textContent = "Open PDF";
      openButton.setAttribute("aria-label", "Open " + file.filename + " in a new tab");
      openButton.addEventListener("click", () => requestNotes(file, openButton, true));
      const actions = document.createElement("div");
      actions.className = "file-actions";
      actions.append(openButton, button);
      row.append(info, actions);
      list.append(row);
    }

    function savePdf(blob, filename) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    }

    async function requestNotes(file = null, button = null, openPdf = false) {
      if (active || panel.hidden || !requireSession()) return;
      let viewer = null;
      let opened = false;
      if (openPdf) {
        viewer = window.open("about:blank", "_blank");
        if (!viewer) {
          status.textContent = "Your browser blocked the PDF tab. Allow pop-ups or use Download PDF.";
          return;
        }
        viewer.opener = null;
        viewer.document.title = "Opening PDF…";
        viewer.document.body.textContent = "Opening PDF…";
      }
      const controller = new AbortController();
      active = controller;
      const timer = setTimeout(() => controller.abort(), file ? 180000 : 90000);
      retry.hidden = true;
      if (file) {
        status.textContent = openPdf ? "Opening PDF…" : "Preparing download…";
        button.textContent = "Preparing…";
        list.querySelectorAll("button").forEach(item => { item.disabled = true; });
      } else {
        list.replaceChildren();
        list.hidden = true;
        status.textContent = "Loading notes…";
      }
      try {
        const url = new URL(api + (file ? "/download" : ""));
        if (file) url.searchParams.set("filename", file.filename);
        const response = await fetch(url, {
          headers: {
            Accept: file ? "application/pdf" : "application/json",
            Authorization: "Bearer " + getAccessToken()
          },
          credentials: "omit", cache: "no-store", redirect: "error", signal: controller.signal
        });
        if (active !== controller || !requireSession()) return;
        if (response.status === 401 || response.status === 403) {
          controls.hidden = true;
          return clearAccessAndRedirect();
        }
        if (file && response.status === 404) {
          list.replaceChildren();
          list.hidden = true;
          status.textContent = "This PDF is no longer available. Reload the list to see current notes.";
          retry.hidden = false;
          return;
        }
        if (!response.ok) throw new Error();
        if (file) {
          const pdf = await response.blob();
          if (active !== controller || !requireSession()) return;
          if (!/^application\/pdf(?:;|$)/i.test(pdf.type) || !pdf.size) throw new Error();
          if (openPdf) {
            if (viewer.closed) {
              status.textContent = "The PDF tab was closed. Please try again.";
              return;
            }
            const objectUrl = URL.createObjectURL(pdf);
            try {
              viewer.location.replace(objectUrl);
              opened = true;
            } catch (error) {
              URL.revokeObjectURL(objectUrl);
              throw error;
            }
            const watcher = setInterval(() => {
              if (viewer.closed) {
                clearInterval(watcher);
                URL.revokeObjectURL(objectUrl);
              }
            }, 2000);
            status.textContent = "PDF opened in a new tab.";
          } else {
            savePdf(pdf, file.filename);
            status.textContent = "Download started.";
          }
        } else {
          const data = await response.json();
          if (active !== controller || !requireSession()) return;
          const files = data.documents;
          if (!Array.isArray(files) || !files.every(item =>
            item && typeof item.filename === "string" && /\.pdf$/i.test(item.filename) &&
            Number.isSafeInteger(item.size_bytes) && item.size_bytes > 0
          )) throw new Error();
          files.forEach(showFile);
          list.hidden = !files.length;
          status.textContent = files.length ? "" : "No notes are available at the moment.";
        }
      } catch {
        if (active !== controller || !requireSession()) return;
        status.textContent = file
          ? (openPdf ? "Unable to open this PDF. Please try again." : "Unable to download this PDF. Please try again.")
          : "Unable to load your notes. Please try again.";
        retry.hidden = Boolean(file);
      } finally {
        clearTimeout(timer);
        if (viewer && !opened && !viewer.closed) viewer.close();
        if (active === controller) {
          active = null;
          if (button) button.textContent = openPdf ? "Open PDF" : "Download PDF";
          list.querySelectorAll("button").forEach(item => { item.disabled = false; });
          if (!file && !panel.hidden && panel.contains(document.activeElement)) {
            panel.scrollIntoView({ block: "nearest" });
          }
        }
      }
    }

    retry.addEventListener("click", () => {
      heading.focus({ preventScroll: true });
      requestNotes();
    });
    window.addEventListener("pagehide", cancelRequest);

    function setPanel(open) {
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      if (open) {
        requestNotes();
        heading.focus({ preventScroll: true });
        panel.scrollIntoView({ block: "nearest", behavior: "auto" });
      } else {
        cancelRequest();
        list.replaceChildren();
        toggle.focus();
      }
    }

    toggle.addEventListener("click", event => {
      if (requireSession(event)) setPanel(panel.hidden);
    });
    close.addEventListener("click", event => {
      if (requireSession(event)) setPanel(false);
    });
    panel.addEventListener("keydown", event => {
      if (event.key === "Escape" && requireSession(event)) setPanel(false);
    });
    document.getElementById("logout").addEventListener("click", () => {
      cancelRequest();
      controls.hidden = true;
      clearAccessAndRedirect();
    });
    content.addEventListener("click", requireSession, true);
    controls.addEventListener("click", requireSession, true);
    content.addEventListener("auxclick", requireSession, true);
    controls.addEventListener("auxclick", requireSession, true);
    window.addEventListener("pagehide", () => { controls.hidden = true; });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) requireSession();
    });
  });
})();
