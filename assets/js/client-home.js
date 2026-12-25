(function () {
  "use strict";

  const api = "https://elevatorsbackend.onrender.com";
  const company = document.documentElement.dataset.client;
  const keys = {
    token: "axl_client_token",
    id: "axl_client_id",
    expiry: "axl_client_token_expires"
  };
  const home = document.getElementById("home");
  const gate = document.getElementById("gate");
  const check = document.getElementById("check");
  const retry = document.getElementById("retry");
  const wake = document.getElementById("wake");
  const notice = document.getElementById("notice");
  const logo = document.querySelector(".mark img");
  if (logo.complete && !logo.naturalWidth) logo.remove();
  else logo.addEventListener("error", () => logo.remove(), { once: true });
  document.getElementById("year").textContent = new Date().getFullYear();

  let activeToken = null;
  let generation = 0;
  let expiryTimer;
  let noticeTimer;

  function session() {
    try {
      const token = sessionStorage.getItem(keys.token);
      const id = sessionStorage.getItem(keys.id);
      const expiry = Number(sessionStorage.getItem(keys.expiry));
      if (token && id === company && Number.isSafeInteger(expiry) && expiry > Date.now()) {
        return { token, expiry };
      }
    } catch {
      return null;
    }
    return null;
  }

  function lock() {
    generation++;
    activeToken = null;
    clearTimeout(expiryTimer);
    clearTimeout(noticeTimer);
    home.hidden = true;
    gate.hidden = false;
    retry.hidden = true;
    wake.disabled = true;
    check.textContent = "";
    notice.textContent = "";
  }

  function logout() {
    lock();
    try {
      Object.values(keys).forEach(key => sessionStorage.removeItem(key));
    } finally {
      window.location.replace("l2all.html");
    }
  }

  async function getJSON(path, token) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);
    try {
      const headers = { Accept: "application/json" };
      if (token) headers.Authorization = "Bearer " + token;
      const response = await fetch(api + path, {
        headers, cache: "no-store", credentials: "omit", redirect: "error", signal: controller.signal
      });
      if (response.status === 401 || response.status === 403) return null;
      if (!response.ok) throw new Error("Server unavailable");
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  async function verify() {
    lock();
    const current = session();
    if (!current) return logout();
    const attempt = generation;
    expiryTimer = setTimeout(logout, Math.max(0, current.expiry - Date.now()));
    check.textContent = "Verifying access…";
    const waiting = setTimeout(() => {
      if (attempt === generation) check.textContent = "Waiting for the server to wake up…";
    }, 4000);
    try {
      const result = await getJSON("/clients/auth/verify?client_id=" + encodeURIComponent(company), current.token);
      if (attempt !== generation) return;
      if (!result || result.ok !== true || result.client_id !== company ||
          result.destination !== company + ".html" || session()?.token !== current.token) {
        return logout();
      }
      activeToken = current.token;
      gate.hidden = true;
      home.hidden = false;
      wake.disabled = false;
    } catch {
      if (attempt !== generation) return;
      check.textContent = "Unable to reach the server. Please try again.";
      retry.hidden = false;
    } finally {
      clearTimeout(waiting);
    }
  }

  function stillValid() {
    return activeToken && session()?.token === activeToken;
  }

  wake.addEventListener("click", async () => {
    if (!stillValid()) return logout();
    const attempt = generation;
    clearTimeout(noticeTimer);
    wake.disabled = true;
    notice.textContent = "Waking the server…";
    try {
      const result = await getJSON("/wake");
      if (attempt !== generation) return;
      if (result?.ok !== true) throw new Error("Server unavailable");
      notice.textContent = "Server is ready.";
    } catch {
      if (attempt === generation) notice.textContent = "Server did not respond. Try again shortly.";
    } finally {
      if (attempt === generation) {
        wake.disabled = false;
        noticeTimer = setTimeout(() => { notice.textContent = ""; }, 4500);
      }
    }
  });

  home.addEventListener("click", event => {
    if (!stillValid()) {
      event.preventDefault();
      logout();
    }
  });
  document.getElementById("logout").addEventListener("click", logout);
  retry.addEventListener("click", verify);
  window.addEventListener("pagehide", lock);
  window.addEventListener("pageshow", event => {
    if (event.persisted) verify();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && activeToken && !stillValid()) logout();
  });
  verify();
})();
