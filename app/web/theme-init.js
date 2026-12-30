(function () {
  var STORAGE_KEY = "raya.appTheme";
  var MOTION_KEY = "raya.reducedMotion";
  var VALID = { light: true, dark: true, system: true };
  var media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  var motionMedia = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var listeners = [];

  function readPreference() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      return VALID[saved] ? saved : "system";
    } catch (_) {
      return "system";
    }
  }

  function readReducedMotion() {
    try {
      return window.localStorage.getItem(MOTION_KEY) === "true";
    } catch (_) {
      return false;
    }
  }

  function resolveTheme(pref) {
    if (pref === "light" || pref === "dark") return pref;
    return media && media.matches ? "dark" : "light";
  }

  function applyReducedMotion(enabled) {
    var root = document.documentElement;
    if (enabled) root.dataset.reducedMotion = "true";
    else delete root.dataset.reducedMotion;
    return !!enabled;
  }

  function applyTheme(pref) {
    var chosen = VALID[pref] ? pref : "system";
    var resolved = resolveTheme(chosen);
    var root = document.documentElement;
    root.dataset.appTheme = resolved;
    root.dataset.appThemePreference = chosen;
    root.style.colorScheme = resolved;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "light" ? "#F3F4F6" : "#0E0F11");
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](chosen, resolved); } catch (_) {}
    }
    return resolved;
  }

  function setPreference(pref) {
    var chosen = VALID[pref] ? pref : "system";
    try { window.localStorage.setItem(STORAGE_KEY, chosen); } catch (_) {}
    return applyTheme(chosen);
  }

  function setReducedMotion(enabled) {
    var next = !!enabled;
    try {
      if (next) window.localStorage.setItem(MOTION_KEY, "true");
      else window.localStorage.removeItem(MOTION_KEY);
    } catch (_) {}
    return applyReducedMotion(next);
  }

  if (media) {
    var onSystemChange = function () {
      if (readPreference() === "system") applyTheme("system");
    };
    if (media.addEventListener) media.addEventListener("change", onSystemChange);
    else if (media.addListener) media.addListener(onSystemChange);
  }

  applyTheme(readPreference());
  applyReducedMotion(readReducedMotion());

  window.__rayaTheme = {
    storageKey: STORAGE_KEY,
    motionStorageKey: MOTION_KEY,
    getPreference: readPreference,
    getResolved: function () { return resolveTheme(readPreference()); },
    setPreference: setPreference,
    getReducedMotion: function () {
      return readReducedMotion() || !!(motionMedia && motionMedia.matches);
    },
    getReducedMotionPreference: readReducedMotion,
    setReducedMotion: setReducedMotion,
    subscribe: function (fn) {
      if (typeof fn === "function") listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (item) { return item !== fn; });
      };
    },
  };
})();
