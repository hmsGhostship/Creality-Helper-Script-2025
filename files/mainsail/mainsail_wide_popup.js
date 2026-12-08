(function () {
  if (document.getElementById("mainsail-wide-macro-popup")) return;
  var s = document.createElement("style");
  s.id = "mainsail-wide-macro-popup";
  s.textContent =
    ".v-menu__content:has(input) { min-width: 380px !important; max-width: 90vw !important; }" +
    ".v-menu__content:has(input) .v-card, .v-menu__content:has(input) .v-card__text { width: 100% !important; max-width: none !important; }";
  document.head.appendChild(s);
})();
