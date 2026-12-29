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
      controls.hidden = true;
      clearAccessAndRedirect();
      return false;
    }

    function setPanel(open) {
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      if (open) {
        heading.focus({ preventScroll: true });
        panel.scrollIntoView({ block: "nearest", behavior: "auto" });
      } else {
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
