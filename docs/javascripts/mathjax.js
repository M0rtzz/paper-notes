(function () {
  var currentScript = document.currentScript;
  var mathjaxSrc = new URL(
    "mathjax/tex-mml-chtml.min.js",
    currentScript ? currentScript.src : document.baseURI
  ).href;
  var loading = null;
  var renderTimer = null;
  var renderToken = 0;
  var renderQueue = Promise.resolve();

  window.MathJax = {
    loader: {
      load: ["[tex]/boldsymbol"]
    },
    tex: {
      inlineMath: [["\\(", "\\)"]],
      displayMath: [["\\[", "\\]"]],
      processEscapes: true,
      processEnvironments: true,
      packages: { "[+]": ["boldsymbol"] }
    },
    options: {
      ignoreHtmlClass: ".*|",
      processHtmlClass: "arithmatex"
    },
    startup: {
      typeset: false
    }
  };

  function hasMath() {
    return !!document.querySelector(".arithmatex");
  }

  function hasUnrenderedMath() {
    var nodes = document.querySelectorAll(".arithmatex");
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i].querySelector("mjx-container")) {
        var text = nodes[i].textContent || "";
        if (text.indexOf("\\(") !== -1 || text.indexOf("\\[") !== -1) {
          return true;
        }
      }
    }
    return false;
  }

  function wait(ms) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, ms);
    });
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(resolve);
      });
    });
  }

  function waitForStablePage() {
    return nextFrame().then(function () {
      return wait(40);
    });
  }

  function loadMathJax() {
    if (window.MathJax && window.MathJax.typesetPromise) {
      return Promise.resolve();
    }
    if (loading) {
      return loading;
    }

    loading = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.id = "MathJax-script";
      script.src = mathjaxSrc;
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return loading;
  }

  function renderMath(token) {
    return waitForStablePage()
      .then(function () {
        if (token !== renderToken || !hasMath() || !hasUnrenderedMath()) {
          return Promise.reject({ stale: true });
        }
        return loadMathJax();
      })
      .then(function () {
        if (window.MathJax.startup && window.MathJax.startup.promise) {
          return window.MathJax.startup.promise;
        }
        return Promise.resolve();
      })
      .then(function () {
        return waitForStablePage();
      })
      .then(function () {
        if (token !== renderToken || !hasMath() || !hasUnrenderedMath()) {
          return;
        }
        if (window.MathJax.typesetClear) {
          window.MathJax.typesetClear([document.body]);
        }
        if (window.MathJax.typesetPromise) {
          return window.MathJax.typesetPromise([document.body]);
        }
        return Promise.resolve();
      })
      .catch(function (error) {
        if (error && error.stale) {
          return;
        }
        console.warn("MathJax failed to load or render", error);
      });
  }

  function scheduleRender() {
    renderToken += 1;
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(function () {
      var token = renderToken;
      renderQueue = renderQueue
        .catch(function () {})
        .then(function () {
          return renderMath(token);
        });
    }, 80);
  }

  if (typeof document$ !== "undefined") {
    document$.subscribe(scheduleRender);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scheduleRender);
  } else {
    scheduleRender();
  }
})();
