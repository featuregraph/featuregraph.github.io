/* Mobile menu: collapses the header links behind a button on narrow screens.
   Without JavaScript the links simply stay visible. */
document.documentElement.classList.add("js");
document.addEventListener("DOMContentLoaded", function () {
  var header = document.querySelector("header");
  var button = header && header.querySelector(".menu-toggle");
  var nav = header && header.querySelector("nav");
  if (!button || !nav) return;
  // The apex app ships an offline copy of the research homepage and connector
  // header. Refresh those public sections from their publishing source.
  var apex = /^(www\.)?featuregraph\.ai$/.test(location.hostname);
  var mirror = document.querySelector('base[href="https://research.featuregraph.ai/"]');
  var home = ["/", "/index.html"].includes(location.pathname);
  var actions = document.querySelector(".fg-product-links");
  // Fly publishes the product entry points. Keep usable HTML links for
  // visitors with JavaScript disabled or an unavailable upstream.
  if (location.hostname === "research.featuregraph.ai" && actions) {
    fetch("https://featuregraph.ai/", { credentials: "omit" })
      .then(function (response) {
        if (!response.ok) throw new Error("Product links unavailable");
        return response.text();
      })
      .then(function (source) {
        var group = new DOMParser().parseFromString(source, "text/html")
          .querySelector(".fg-product-links, main.page-shell > .audience-bar");
        if (!group) return;
        var buttons = Array.from(group.querySelectorAll("a")).map(function (item) {
          var target = new URL(item.getAttribute("href"), "https://featuregraph.ai/");
          if (target.origin !== "https://featuregraph.ai") throw new Error("Unexpected product URL");
          var link = document.createElement("a");
          link.href = target.href;
          link.textContent = item.textContent;
          return link;
        });
        if (!buttons.length) return;
        var label = document.createElement("span");
        label.textContent = group.querySelector("span")?.textContent || "";
        actions.replaceChildren(label, ...buttons);
      })
      .catch(function () { /* The embedded product links remain available. */ });
  }
  if (apex && mirror && (home || ["/connect", "/connect/"].includes(location.pathname))) {
    fetch(new URL("index.html", mirror.href), { credentials: "omit" })
      .then(function (response) {
        if (!response.ok) throw new Error("Homepage unavailable");
        return response.text();
      })
      .then(function (source) {
        var published = new DOMParser().parseFromString(source, "text/html");
        var links = published.querySelector("#site-nav");
        if (!links) return;
        if (!home) links.querySelectorAll("[aria-current]").forEach(function (link) {
          link.removeAttribute("aria-current");
        });
        nav.replaceChildren(...links.children);
        // Older Fly releases placed a different action row inside main.
        // Promote the current public row until those releases are replaced.
        if (!actions) {
          var publishedActions = published.querySelector(".fg-product-links");
          if (publishedActions) {
            document.querySelector("main.page-shell > .audience-bar")?.remove();
            header.after(publishedActions);
          }
        }
        if (home) {
          var content = published.querySelector("main.page-shell");
          if (content) {
            document.querySelector("main.page-shell").replaceWith(content);
          }
        }
      })
      .catch(function () { /* Keep the bundled markup if the research host is offline. */ });
  }
  function setOpen(open) {
    header.classList.toggle("nav-open", open);
    button.setAttribute("aria-expanded", open ? "true" : "false");
  }
  button.addEventListener("click", function () {
    setOpen(!header.classList.contains("nav-open"));
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setOpen(false);
  });
  nav.addEventListener("click", function (e) {
    if (e.target.closest("a")) setOpen(false);
  });
  window.matchMedia("(min-width: 801px)").addEventListener("change", function (e) {
    if (e.matches) setOpen(false);
  });
});
