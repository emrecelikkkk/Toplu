/* 1) Çevrimdışı önbellek (yalnızca https / localhost).
   2) Geliştirici ibaresi: config.js içindeki developer alanından okunur. */
if ("serviceWorker" in navigator && window.top === window.self && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  });
}
(function () {
  var c = window.HDO_CONFIG || {};
  if (!c.developer) return;
  function ekle() {
    var f = document.createElement("footer"), ic = f;
    f.className = "alt";
    if (c.developerUrl) {
      ic = document.createElement("a");
      ic.href = c.developerUrl; ic.target = "_blank"; ic.rel = "noopener";
      f.appendChild(ic);
    }
    ic.textContent = c.developer;
    document.body.appendChild(f);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ekle); else ekle();
})();
