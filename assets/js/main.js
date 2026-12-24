(function () {
  "use strict";

  /* 1. Light / Dark Theme Toggle (Light-first default)
     ---------------------------------------------------------------------- */
  var themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var isDark = document.documentElement.getAttribute("data-theme") === "dark";
      if (isDark) {
        document.documentElement.removeAttribute("data-theme");
        try { localStorage.setItem("ak-theme", "light"); } catch (e) {}
      } else {
        document.documentElement.setAttribute("data-theme", "dark");
        try { localStorage.setItem("ak-theme", "dark"); } catch (e) {}
      }
    });
  }

  /* 2. Mobile Navigation Drawer
     ---------------------------------------------------------------------- */
  var navToggle = document.getElementById("nav-toggle");
  var siteNav = document.getElementById("site-nav");
  if (navToggle && siteNav) {
    navToggle.addEventListener("click", function () {
      var open = siteNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    siteNav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        siteNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* 3. Scroll-Spy Active Navigation Highlighting (Landing Page)
     ---------------------------------------------------------------------- */
  var spySections = Array.prototype.slice.call(document.querySelectorAll("section[data-spy]"));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".site-nav a[data-section]"));

  if (spySections.length && navLinks.length && "IntersectionObserver" in window) {
    var setActiveSection = function (id) {
      navLinks.forEach(function (link) {
        link.classList.toggle("is-active", link.getAttribute("data-section") === id);
      });
    };

    var spyObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          setActiveSection(entry.target.id);
        }
      });
    }, { rootMargin: "-35% 0px -55% 0px", threshold: 0 });

    spySections.forEach(function (sec) { spyObserver.observe(sec); });
  }

  /* 4. Scroll-Triggered Reveal Animations (Timeline, Cards, Radar)
     ---------------------------------------------------------------------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal, .tl-item, .radar-panel"));
  if (revealEls.length) {
    if ("IntersectionObserver" in window) {
      var revealObserver = new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });

      revealEls.forEach(function (el) { revealObserver.observe(el); });
    } else {
      revealEls.forEach(function (el) { el.classList.add("is-visible"); });
    }
  }

  /* 5. Interactive Competency Radar Chart (SVG with 4 Outer Category Arcs)
     ---------------------------------------------------------------------- */
  var radarDataEl = document.getElementById("radar-data");
  var radarSvg = document.getElementById("competency-radar-svg");
  var inspectorEl = document.getElementById("radar-inspector");

  if (radarDataEl && radarSvg && inspectorEl) {
    try {
      var radar = JSON.parse(radarDataEl.textContent || "{}");
      var axes = Array.isArray(radar.axes) ? radar.axes : [];
      var groups = Array.isArray(radar.groups) ? radar.groups : [];
      var projectsBaseUrl = radarSvg.getAttribute("data-projects-url") || "/projects/";

      if (axes.length >= 3) {
        renderRadar(radarSvg, inspectorEl, groups, axes, projectsBaseUrl);
      }
    } catch (err) {
      console.error("Failed to render competency radar:", err);
    }
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    }
    return el;
  }

  function polar(cx, cy, r, angleRad) {
    return {
      x: cx + r * Math.cos(angleRad),
      y: cy + r * Math.sin(angleRad)
    };
  }

  function renderRadar(svg, inspector, groups, axes, projectsBaseUrl) {
    var cx = 300;
    var cy = 280;
    var maxR = 124;
    var levels = 5;
    var n = axes.length;
    var step = (Math.PI * 2) / n;
    var startAngle = -Math.PI / 2 + step / 2; // symmetrical pairs per quadrant

    svg.innerHTML = "";
    var defs = svgEl("defs");

    // Arrowhead marker for outer category arcs (matching ResearchGate inspiration)
    var marker = svgEl("marker", {
      id: "arc-arrow",
      viewBox: "0 0 8 8",
      refX: "6",
      refY: "4",
      markerWidth: "5",
      markerHeight: "5",
      orient: "auto"
    });
    marker.appendChild(svgEl("path", { d: "M0,1 L7,4 L0,7 z", fill: "currentColor" }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    // 1. Concentric grid rings (levels 1..5, with dashed level 4 reference ring)
    var gridG = svgEl("g", { class: "radar-grid" });
    for (var lvl = 1; lvl <= levels; lvl++) {
      var r = (maxR * lvl) / levels;
      var ringPts = [];
      for (var i = 0; i < n; i++) {
        var pt = polar(cx, cy, r, startAngle + i * step);
        ringPts.push(pt.x.toFixed(1) + "," + pt.y.toFixed(1));
      }
      gridG.appendChild(svgEl("polygon", {
        points: ringPts.join(" "),
        class: lvl === 4 ? "radar-ring-ref" : "radar-ring"
      }));
    }

    // 2. Radial spokes
    for (var s = 0; s < n; s++) {
      var endPt = polar(cx, cy, maxR, startAngle + s * step);
      gridG.appendChild(svgEl("line", {
        x1: cx, y1: cy,
        x2: endPt.x.toFixed(1),
        y2: endPt.y.toFixed(1),
        class: "radar-spoke"
      }));
    }
    svg.appendChild(gridG);

    // 3. Outer group arcs with curved labels (4 quadrants)
    var arcR = maxR + 108;
    var labelArcR = maxR + 124;
    var groupG = svgEl("g", { class: "radar-groups" });

    groups.forEach(function (grp) {
      var indices = [];
      axes.forEach(function (ax, idx) {
        if (ax.group === grp.id) indices.push(idx);
      });
      if (!indices.length) return;

      var firstIdx = indices[0];
      var lastIdx = indices[indices.length - 1];
      var a1 = startAngle + firstIdx * step - step * 0.34;
      var a2 = startAngle + lastIdx * step + step * 0.34;

      var p1 = polar(cx, cy, arcR, a1);
      var p2 = polar(cx, cy, arcR, a2);
      var largeArc = (a2 - a1) > Math.PI ? 1 : 0;

      var arcPath = svgEl("path", {
        d: "M " + p1.x.toFixed(1) + " " + p1.y.toFixed(1) +
           " A " + arcR + " " + arcR + " 0 " + largeArc + " 1 " +
           p2.x.toFixed(1) + " " + p2.y.toFixed(1),
        class: "radar-group-arc",
        "marker-end": "url(#arc-arrow)"
      });
      groupG.appendChild(arcPath);

      // Text path along outer arc (flip bottom arcs so text reads upright)
      var midA = (a1 + a2) / 2;
      var isBottom = Math.sin(midA) > 0.25;
      var tp1 = polar(cx, cy, labelArcR, isBottom ? a2 : a1);
      var tp2 = polar(cx, cy, labelArcR, isBottom ? a1 : a2);
      var sweep = isBottom ? 0 : 1;
      var pathId = "grp-arc-" + grp.id;

      defs.appendChild(svgEl("path", {
        id: pathId,
        d: "M " + tp1.x.toFixed(1) + " " + tp1.y.toFixed(1) +
           " A " + labelArcR + " " + labelArcR + " 0 " + largeArc + " " + sweep + " " +
           tp2.x.toFixed(1) + " " + tp2.y.toFixed(1)
      }));

      var textEl = svgEl("text", { class: "radar-group-text", dy: isBottom ? "4" : "0" });
      var textPath = svgEl("textPath", {
        href: "#" + pathId,
        startOffset: "50%",
        "text-anchor": "middle"
      });
      textPath.textContent = grp.label;
      textEl.appendChild(textPath);
      groupG.appendChild(textEl);
    });
    svg.appendChild(groupG);

    // 4. Data polygon
    var polyPts = [];
    var nodeCoords = [];
    axes.forEach(function (ax, idx) {
      var val = Math.max(0, Math.min(5, Number(ax.score) || 0));
      var r = (maxR * val) / levels;
      var pt = polar(cx, cy, r, startAngle + idx * step);
      polyPts.push(pt.x.toFixed(1) + "," + pt.y.toFixed(1));
      nodeCoords.push(pt);
    });

    var polyEl = svgEl("polygon", {
      points: polyPts.join(" "),
      class: "radar-polygon"
    });
    svg.appendChild(polyEl);

    // 5. Interactive nodes & axis labels
    var nodesG = svgEl("g", { class: "radar-nodes" });
    var labelsG = svgEl("g", { class: "radar-labels" });
    var nodeGroups = [];
    var labelEls = [];

    function selectAxis(index) {
      var ax = axes[index];
      if (!ax) return;

      nodeGroups.forEach(function (g, i) { g.classList.toggle("is-active", i === index); });
      labelEls.forEach(function (l, i) { l.classList.toggle("is-active", i === index); });

      var highlights = Array.isArray(ax.highlights) ? ax.highlights : [];
      var tools = Array.isArray(ax.key_tools) ? ax.key_tools : [];
      var projHtml = "";
      if (highlights.length) {
        projHtml = '<ul class="inspector-projects">' + highlights.map(function (h) {
          var org = h.company ? '<span class="proj-org">' + escapeHtml(h.company) + '</span>' : "";
          return '<li><a href="' + escapeHtml(h.url || projectsBaseUrl) + '">' + escapeHtml(h.title) + '</a>' + org + '</li>';
        }).join("") + '</ul>';
      }

      var toolsHtml = tools.length
        ? '<div class="mini-tags">' + tools.map(function (t) { return '<span>' + escapeHtml(t) + '</span>'; }).join("") + '</div>'
        : "";

      var filterUrl = projectsBaseUrl + "?competency=" + encodeURIComponent(ax.id);
      var countLabel = ax.project_count === 1 ? "1 project" : ax.project_count + " projects";

      inspector.innerHTML =
        '<div class="inspector-top">' +
          '<span class="inspector-title">' + escapeHtml(ax.label) + '</span>' +
          '<span class="inspector-score">' + Number(ax.score).toFixed(1) + ' / 5.0 · ' + countLabel + '</span>' +
        '</div>' +
        '<p class="inspector-desc">' + escapeHtml(ax.description || "") + '</p>' +
        projHtml +
        '<div class="inspector-footer">' +
          toolsHtml +
          '<a class="btn btn-ghost btn-sm" href="' + filterUrl + '">View matching projects →</a>' +
        '</div>';
    }

    axes.forEach(function (ax, idx) {
      var pt = nodeCoords[idx];
      var ng = svgEl("g", { class: "radar-node-group", tabindex: "0", role: "button", "aria-label": ax.label + ", score " + ax.score + " out of 5" });
      ng.appendChild(svgEl("circle", { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: "12", fill: "transparent" }));
      ng.appendChild(svgEl("circle", { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: "5", class: "radar-node" }));
      ng.addEventListener("mouseenter", function () { selectAxis(idx); });
      ng.addEventListener("focus", function () { selectAxis(idx); });
      ng.addEventListener("click", function () { selectAxis(idx); });
      nodesG.appendChild(ng);
      nodeGroups.push(ng);

      var angle = startAngle + idx * step;
      var lp = polar(cx, cy, maxR + 18, angle);
      var cosA = Math.cos(angle);
      var anchor = Math.abs(cosA) < 0.18 ? "middle" : (cosA > 0 ? "start" : "end");

      var lbl = svgEl("text", {
        x: lp.x.toFixed(1),
        y: lp.y.toFixed(1),
        "text-anchor": anchor,
        class: "radar-axis-label"
      });
      var rawLabel = ax.short_label || ax.label || "";
      var lines = splitAxisLabel(rawLabel);
      lines.forEach(function (line, li) {
        var dy = li === 0 ? (lines.length > 1 ? "-0.25em" : "0.35em") : "1.2em";
        var tspan = svgEl("tspan", { x: lp.x.toFixed(1), dy: dy });
        tspan.textContent = line;
        lbl.appendChild(tspan);
      });
      lbl.addEventListener("mouseenter", function () { selectAxis(idx); });
      lbl.addEventListener("click", function () { selectAxis(idx); });
      labelsG.appendChild(lbl);
      labelEls.push(lbl);
    });

    svg.appendChild(nodesG);
    svg.appendChild(labelsG);

    // Pre-select the highest-scoring axis
    var bestIdx = 0;
    axes.forEach(function (ax, idx) {
      if ((Number(ax.score) || 0) > (Number(axes[bestIdx].score) || 0)) bestIdx = idx;
    });
    selectAxis(bestIdx);
  }

  function splitAxisLabel(label) {
    if (label.length <= 13) return [label];
    var ampIdx = label.indexOf(" & ");
    if (ampIdx !== -1) {
      return [label.slice(0, ampIdx + 2).trim(), label.slice(ampIdx + 3).trim()];
    }
    var parts = label.split(" ");
    if (parts.length < 2) return [label];
    var mid = Math.ceil(parts.length / 2);
    return [parts.slice(0, mid).join(" "), parts.slice(mid).join(" ")];
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* 6. Interactive Filter Bar (/projects/)
     ---------------------------------------------------------------------- */
  var filterRoot = document.getElementById("projects-filter-root");
  if (filterRoot) {
    var tabBtns = Array.prototype.slice.call(filterRoot.querySelectorAll(".tab-btn"));
    var pillBtns = Array.prototype.slice.call(filterRoot.querySelectorAll(".filter-pill"));
    var cards = Array.prototype.slice.call(document.querySelectorAll("#projects-grid .card"));
    var summaryEl = document.getElementById("results-summary");
    var emptyEl = document.getElementById("projects-empty");
    var resetBtn = document.getElementById("reset-filters");

    var state = { category: "professional", competency: "all" };

    // Support direct links from radar chart (?competency=embedded_control)
    try {
      var params = new URLSearchParams(window.location.search);
      var qComp = params.get("competency");
      if (qComp) {
        var matchingPill = pillBtns.find(function (b) { return b.getAttribute("data-competency") === qComp; });
        if (matchingPill) {
          state.competency = qComp;
          state.category = "all"; // show all matching projects when jumping from radar
        }
      }
      var qTab = params.get("tab");
      if (qTab && ["professional", "academic", "all"].indexOf(qTab) !== -1) {
        state.category = qTab;
      }
    } catch (e) {}

    // If URL hash points to a specific academic project, ensure its tab is active
    if (window.location.hash) {
      var targetCard = document.querySelector(window.location.hash);
      if (targetCard && targetCard.classList.contains("card")) {
        var cardCat = targetCard.getAttribute("data-category");
        if (cardCat && cardCat !== state.category && state.category !== "all") {
          state.category = cardCat;
        }
      }
    }

    function applyFilters() {
      tabBtns.forEach(function (b) {
        var active = b.getAttribute("data-category") === state.category;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      pillBtns.forEach(function (b) {
        var active = b.getAttribute("data-competency") === state.competency;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });

      var shown = 0;
      cards.forEach(function (card) {
        var cat = card.getAttribute("data-category") || "professional";
        var comps = (card.getAttribute("data-competencies") || "").split(/\s+/).filter(Boolean);
        var matchCat = state.category === "all" || cat === state.category;
        var matchComp = state.competency === "all" || comps.indexOf(state.competency) !== -1;
        var visible = matchCat && matchComp;
        card.classList.toggle("is-hidden", !visible);
        if (visible) shown++;
      });

      if (summaryEl) {
        summaryEl.textContent = "Showing " + shown + " of " + cards.length + " projects";
      }
      if (emptyEl) {
        emptyEl.classList.toggle("is-visible", shown === 0);
      }
    }

    tabBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.category = btn.getAttribute("data-category") || "professional";
        applyFilters();
      });
    });

    pillBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.competency = btn.getAttribute("data-competency") || "all";
        applyFilters();
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.category = "all";
        state.competency = "all";
        applyFilters();
      });
    }

    applyFilters();
  }

  /* 7. Copy Email Button
     ---------------------------------------------------------------------- */
  var copyBtn = document.getElementById("copy-email-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var email = copyBtn.getAttribute("data-email") || "";
      if (!email) return;
      var origText = copyBtn.textContent;
      var markCopied = function () {
        copyBtn.textContent = "Copied!";
        setTimeout(function () { copyBtn.textContent = origText; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(markCopied, markCopied);
      } else {
        var ta = document.createElement("textarea");
        ta.value = email;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta);
        markCopied();
      }
    });
  }

  /* 8. Lazy Video Embeds & Image Lightbox
     ---------------------------------------------------------------------- */
  document.addEventListener("toggle", function (e) {
    var d = e.target;
    if (!d.matches || !d.matches("details.video-box") || !d.open) return;
    var f = d.querySelector("iframe[data-src]");
    if (f) { f.src = f.dataset.src; f.removeAttribute("data-src"); }
  }, true);

  var dlg = document.getElementById("lightbox");
  if (dlg) {
    var img = dlg.querySelector("img");
    var count = dlg.querySelector(".lb-count");
    var items = [];
    var index = 0;

    function show(i) {
      index = (i + items.length) % items.length;
      img.src = items[index].href;
      img.alt = items[index].querySelector("img").alt;
      count.textContent = items.length > 1 ? (index + 1) + " / " + items.length : "";
      dlg.classList.toggle("single", items.length < 2);
    }

    document.addEventListener("click", function (e) {
      var a = e.target.closest("a.thumb");
      if (a) {
        e.preventDefault();
        items = Array.prototype.slice.call(a.closest(".gallery").querySelectorAll("a.thumb"));
        show(items.indexOf(a));
        dlg.showModal();
        return;
      }
      if (!dlg.open) return;
      if (e.target.closest(".lb-prev")) show(index - 1);
      else if (e.target.closest(".lb-next")) show(index + 1);
      else if (e.target === dlg || e.target.closest(".lb-close")) dlg.close();
    });

    document.addEventListener("keydown", function (e) {
      if (!dlg.open || items.length < 2) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
    });

    var startX = null;
    dlg.addEventListener("touchstart", function (e) {
      startX = e.touches[0].clientX;
    }, { passive: true });
    dlg.addEventListener("touchend", function (e) {
      if (startX === null || items.length < 2) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
      startX = null;
    });

    dlg.addEventListener("close", function () { img.removeAttribute("src"); });
  }
})();
