"use strict";

function startClientGenerator(start) {
  const keys = ["axl_client_token", "axl_client_id", "axl_client_token_expires"];
  const allowed = new Set(["colbeck", "donald", "tera", "peerless"]);
  const status = document.getElementById("client-status");
  const content = document.getElementById("client-page");
  let session;
  let timer;

  function readSession() {
    try {
      const [token, id, expiry] = keys.map(key => sessionStorage.getItem(key));
      const expires = Number(expiry);
      if (token && allowed.has(id) && Number.isSafeInteger(expires) && expires > Date.now()) {
        return {token, id, expires};
      }
    } catch {
      return null;
    }
    return null;
  }

  function redirect() {
    content.hidden = true;
    clearTimeout(timer);
    try {
      if (!session || sessionStorage.getItem(keys[0]) === session.token) {
        keys.forEach(key => sessionStorage.removeItem(key));
      }
    } finally {
      location.replace("l2all.html");
    }
  }

  function getToken() {
    const current = readSession();
    return current && current.token === session.token && current.id === session.id
      ? current.token : "";
  }

  async function verify() {
    session = readSession();
    if (!session) return redirect();
    clearTimeout(timer);
    timer = setTimeout(redirect, Math.max(0, session.expires - Date.now()));
    status.textContent = "Verifying access…";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);
    let result;
    try {
      const response = await fetch(
        "https://elevatorsbackend.onrender.com/clients/auth/verify?client_id=" + session.id,
        {headers: {Authorization: "Bearer " + session.token}, cache: "no-store",
         credentials: "omit", redirect: "error", signal: controller.signal}
      );
      if (response.status === 401 || response.status === 403) return redirect();
      if (!response.ok) throw new Error();
      result = await response.json();
    } catch {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "primary-button";
      retry.textContent = "Try again";
      retry.onclick = verify;
      status.textContent = "Unable to reach the server. ";
      status.append(retry);
      return;
    } finally {
      clearTimeout(timeout);
    }
    const home = session.id + ".html";
    if (!getToken() || !result || result.ok !== true ||
        result.client_id !== session.id || result.destination !== home) return redirect();
    document.querySelector(".main-site-link").href = home;
    status.hidden = true;
    content.hidden = false;
    start({home, name: session.id.toUpperCase(), getAccessToken: getToken, clearAccessAndRedirect: redirect});
  }

  window.addEventListener("pagehide", () => { content.hidden = true; });
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && session && !getToken()) redirect();
  });
  verify();
}
