/* 1) Çevrimdışı önbellek (yalnızca https / localhost).
   2) Geliştirici ibaresi: config.js içindeki developer alanından okunur. */
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  });
}
(function () {
  var c = window.HDO_CONFIG || {};
  if (!c.developer) return;
  function ekle() {
    var f = document.createElement("footer");
    f.setAttribute("style", "text-align:center;font:13px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#5b7482;padding:16px 14px calc(16px + env(safe-area-inset-bottom,0px));margin-top:8px");
    var metin = document.createTextNode(c.developer);
    if (c.developerUrl) {
      var a = document.createElement("a");
      a.href = c.developerUrl; a.target = "_blank"; a.rel = "noopener";
      a.setAttribute("style", "color:inherit");
      a.appendChild(metin); f.appendChild(a);
    } else f.appendChild(metin);
    document.body.appendChild(f);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ekle); else ekle();
})();
