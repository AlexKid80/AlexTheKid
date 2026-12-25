(function () {
  "use strict";

  const API_BASE = "https://elevatorsbackend.onrender.com";
  const TOKEN_KEY = "axl_client_token";
  const EXPIRES_KEY = "axl_client_token_expires";
  const CLIENT_KEY = "axl_client_id";
  const clients = new Set(["colbeck", "peerless", "donald", "tera"]);

  const form = document.getElementById("accessForm");
  const input = document.getElementById("pinInput");
  const status = document.getElementById("statusMessage");
  const unlock = form.querySelector('button[type="submit"]');
  const wake = document.getElementById("wakeServerButton");
  document.getElementById("year").textContent = new Date().getFullYear();

  const logo = document.querySelector(".brand-mark img");
  function useDisplayIcon() {
    const icon = document.querySelector(".badge-display svg").cloneNode(true);
    icon.setAttribute("width", "70%");
    logo.replaceWith(icon);
  }
  if (logo.complete && !logo.naturalWidth) useDisplayIcon();
  else logo.addEventListener("error", useDisplayIcon, { once: true });

  let wakeAttempt = 0;

  function show(message, type = "") {
    status.textContent = message;
    status.className = "status-message" + (type ? " " + type : "");
  }

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(EXPIRES_KEY);
    sessionStorage.removeItem(CLIENT_KEY);
  }

  async function request(path, options) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);
    try {
      const response = await fetch(API_BASE + path, {
        ...options,
        signal: controller.signal,
        cache: "no-store",
        credentials: "omit",
        redirect: "error"
      });
      if (!response.ok) throw new Error(String(response.status));
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  function setBusy(busy) {
    input.disabled = busy;
    wake.disabled = busy;
    unlock.disabled = busy;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (unlock.disabled) return;
    wakeAttempt++;
    wake.disabled = false;
    const pin = input.value.trim();
    input.value = "";
    try {
      clearSession();
    } catch {
      show("Allow session storage in your browser and try again.", "error");
      return;
    }
    if (!/^[0-9]{4}$/.test(pin)) {
      show(pin ? "Wrong PIN." : "Enter PIN.", "error");
      input.focus();
      return;
    }

    setBusy(true);
    show("Checking PIN…");
    const waiting = setTimeout(() => show("Waiting for the server to wake up…"), 4000);
    try {
      const result = await request("/clients/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ pin })
      });
      if (!result || !clients.has(result.client_id) ||
          result.destination !== result.client_id + ".html" ||
          typeof result.token !== "string" || !result.token.trim() ||
          !Number.isSafeInteger(result.expires_in) || result.expires_in <= 0) {
        throw new Error("invalid-response");
      }
      const expiresAt = Date.now() + result.expires_in * 1000;
      sessionStorage.setItem(CLIENT_KEY, result.client_id);
      sessionStorage.setItem(EXPIRES_KEY, String(expiresAt));
      sessionStorage.setItem(TOKEN_KEY, result.token);
      show("Access granted. Opening your page…", "success");
      window.location.replace(result.destination);
    } catch (error) {
      setBusy(false);
      try {
        clearSession();
      } catch {
        show("Allow session storage in your browser and try again.", "error");
        return;
      }
      if (error.message === "401") {
        show("Wrong PIN.", "error");
      } else {
        show("Unable to verify access. Wake the server and try again.", "error");
      }
      input.focus();
    } finally {
      clearTimeout(waiting);
    }
  });

  wake.addEventListener("click", async () => {
    if (wake.disabled) return;
    const attempt = ++wakeAttempt;
    wake.disabled = true;
    show("Waking the server…");
    try {
      const result = await request("/wake", { method: "GET" });
      if (!result || result.ok !== true) throw new Error("wake-failed");
      if (attempt === wakeAttempt) {
        show("Server is ready. Enter your PIN.", "success");
      }
    } catch {
      if (attempt === wakeAttempt) {
        show("Server did not respond. Try again shortly.", "error");
      }
    } finally {
      if (attempt === wakeAttempt) wake.disabled = false;
    }
  });

  if (window.matchMedia("(pointer: fine)").matches) input.focus();
})();
