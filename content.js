(() => {
  const HOST_ID = "chatgpt-render-plus-map";
  const MESSAGE_SELECTOR =
    '[data-message-author-role="user"], [data-message-author-role="assistant"]';

  if (document.getElementById(HOST_ID)) {
    return;
  }

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.setAttribute("aria-label", "ChatGPT conversation navigation");

  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
      color: #202123;
      font: 13px/1.4 Inter, ui-sans-serif, system-ui, sans-serif;
      position: fixed;
      inset: 88px 16px 96px auto;
      width: 248px;
      z-index: 2147483000;
      pointer-events: none;
      color-scheme: light dark;
    }

    * { box-sizing: border-box; }

    .panel, .launcher {
      pointer-events: auto;
      border: 1px solid rgba(128, 128, 128, .28);
      background: Canvas;
      color: CanvasText;
      box-shadow: 0 8px 28px rgba(0, 0, 0, .16);
    }

    .panel {
      display: flex;
      flex-direction: column;
      height: 100%;
      max-height: 720px;
      overflow: hidden;
      border-radius: 14px;
    }

    .header {
      align-items: center;
      border-bottom: 1px solid rgba(128, 128, 128, .2);
      display: flex;
      flex: 0 0 auto;
      justify-content: space-between;
      padding: 11px 12px;
    }

    .title { font-size: 13px; font-weight: 650; }
    .count { color: GrayText; font-size: 11px; margin-left: 6px; }

    button {
      color: inherit;
      font: inherit;
    }

    .icon-button, .launcher {
      align-items: center;
      cursor: pointer;
      display: inline-flex;
      justify-content: center;
    }

    .icon-button {
      background: transparent;
      border: 0;
      border-radius: 7px;
      height: 28px;
      width: 28px;
    }

    .icon-button:hover, .launcher:hover, .item:hover {
      background: color-mix(in srgb, CanvasText 8%, Canvas);
    }

    .list {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 6px;
      overflow: auto;
      overscroll-behavior: contain;
      padding: 9px;
      scrollbar-width: thin;
    }

    .item {
      background: transparent;
      border: 1px solid transparent;
      border-radius: 9px;
      cursor: pointer;
      min-width: 0;
      padding: 8px 9px;
      text-align: left;
      width: 100%;
    }

    .item[aria-current="location"] {
      background: color-mix(in srgb, #10a37f 12%, Canvas);
      border-color: color-mix(in srgb, #10a37f 40%, transparent);
    }

    .item-heading {
      align-items: center;
      display: flex;
      gap: 7px;
      margin-bottom: 3px;
    }

    .role {
      color: GrayText;
      flex: 0 0 auto;
      font-size: 10px;
    }

    .preview {
      display: -webkit-box;
      font-size: 12px;
      line-height: 1.35;
      overflow: hidden;
      overflow-wrap: anywhere;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }

    .empty {
      color: GrayText;
      margin: auto;
      padding: 18px;
      text-align: center;
    }

    .launcher {
      background: color-mix(in srgb, Canvas 94%, CanvasText);
      border-radius: 999px;
      bottom: 0;
      height: 42px;
      padding: 0 14px;
      position: absolute;
      right: 0;
    }

    [hidden] { display: none !important; }

    @media (max-width: 760px) {
      :host {
        bottom: 82px;
        inset: auto 10px 82px auto;
        max-height: 46vh;
        width: min(248px, calc(100vw - 20px));
      }
      .panel { height: min(46vh, 440px); }
      .launcher { bottom: -54px; }
    }
  `;

  const panel = document.createElement("section");
  panel.className = "panel";
  panel.setAttribute("aria-label", "Conversation map");

  const header = document.createElement("header");
  header.className = "header";

  const heading = document.createElement("div");
  const title = document.createElement("span");
  title.className = "title";
  title.textContent = "会话导航";

  const count = document.createElement("span");
  count.className = "count";
  count.setAttribute("aria-live", "polite");

  const closeButton = document.createElement("button");
  closeButton.className = "icon-button";
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "关闭会话导航");
  closeButton.textContent = "×";

  const list = document.createElement("nav");
  list.className = "list";
  list.setAttribute("aria-label", "对话轮次");

  const launcher = document.createElement("button");
  launcher.className = "launcher";
  launcher.type = "button";
  launcher.textContent = "打开会话导航";
  launcher.hidden = true;

  heading.append(title, count);
  header.append(heading, closeButton);
  panel.append(header, list);
  shadow.append(style, panel, launcher);
  document.documentElement.append(host);

  let messages = [];
  const itemByMessage = new Map();
  let refreshTimer = 0;
  let scrollFrame = 0;

  function getMessages() {
    return Array.from(document.querySelectorAll(MESSAGE_SELECTOR)).filter(
      (message) => {
        const style = window.getComputedStyle(message);
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          message.getClientRects().length > 0
        );
      }
    );
  }

  function getPreview(message) {
    const text = (message.innerText || message.textContent || "")
      .replace(/\s+/g, " ")
      .trim();

    if (!text) {
      return "（无文字内容）";
    }

    return text.length > 110 ? `${text.slice(0, 110)}…` : text;
  }

  function createItem(message) {
    const button = document.createElement("button");
    button.className = "item";
    button.type = "button";

    const itemHeading = document.createElement("span");
    itemHeading.className = "item-heading";

    const role = document.createElement("span");
    role.className = "role";
    role.textContent =
      message.getAttribute("data-message-author-role") === "user"
        ? "你"
        : "ChatGPT";

    const preview = document.createElement("span");
    preview.className = "preview";
    preview.textContent = getPreview(message);

    itemHeading.append(role);
    button.append(itemHeading, preview);
    button.addEventListener("click", () => {
      message.scrollIntoView({ behavior: "smooth", block: "start" });
      markActive(messages.indexOf(message));
    });

    return button;
  }

  function updateItem(button, message) {
    const role = button.querySelector(".role");
    const preview = button.querySelector(".preview");
    const nextRole =
      message.getAttribute("data-message-author-role") === "user"
        ? "你"
        : "ChatGPT";
    const nextPreview = getPreview(message);

    if (role.textContent !== nextRole) {
      role.textContent = nextRole;
    }
    if (preview.textContent !== nextPreview) {
      preview.textContent = nextPreview;
    }
  }

  function markActive(index) {
    const items = list.querySelectorAll(".item");
    items.forEach((item, itemIndex) => {
      if (itemIndex === index) {
        item.setAttribute("aria-current", "location");
      } else {
        item.removeAttribute("aria-current");
      }
    });
  }

  function refresh() {
    messages = getMessages();
    count.textContent = messages.length ? `${messages.length} 条` : "";

    if (messages.length === 0) {
      itemByMessage.clear();
      const empty = list.querySelector(".empty") || document.createElement("p");
      empty.className = "empty";
      empty.textContent = "当前页面没有可导航的对话内容";
      list.replaceChildren(empty);
      return;
    }

    const empty = list.querySelector(".empty");
    if (empty) {
      empty.remove();
    }

    const activeMessages = new Set(messages);
    for (const message of itemByMessage.keys()) {
      if (!activeMessages.has(message)) {
        itemByMessage.delete(message);
      }
    }

    const items = messages.map((message) => {
      let button = itemByMessage.get(message);
      if (!button) {
        button = createItem(message);
        itemByMessage.set(message, button);
      }
      updateItem(button, message);
      return button;
    });

    items.forEach((item, index) => {
      const currentItem = list.children[index];
      if (currentItem !== item) {
        list.insertBefore(item, currentItem || null);
      }
    });

    while (list.children.length > items.length) {
      list.lastElementChild.remove();
    }

    updateActiveFromScroll();
  }

  function isMessageRelated(node) {
    const element =
      node instanceof Element ? node : node && node.parentElement;

    return Boolean(
      element &&
        (element.matches(MESSAGE_SELECTOR) ||
          element.closest(MESSAGE_SELECTOR))
    );
  }

  function scheduleRefresh(records) {
    if (!records.some((record) => isMessageRelated(record.target) ||
      Array.from(record.addedNodes || []).some(isMessageRelated) ||
      Array.from(record.removedNodes || []).some(isMessageRelated))) {
      return;
    }

    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(refresh, 180);
  }

  function updateActiveFromScroll() {
    if (!messages.length || scrollFrame) {
      return;
    }

    scrollFrame = window.requestAnimationFrame(() => {
      scrollFrame = 0;
      const targetY = Math.min(window.innerHeight * 0.34, 280);
      let activeIndex = 0;
      let closestDistance = Number.POSITIVE_INFINITY;

      messages.forEach((message, index) => {
        const distance = Math.abs(message.getBoundingClientRect().top - targetY);
        if (distance < closestDistance) {
          closestDistance = distance;
          activeIndex = index;
        }
      });

      markActive(activeIndex);
    });
  }

  closeButton.addEventListener("click", () => {
    panel.hidden = true;
    launcher.hidden = false;
  });

  launcher.addEventListener("click", () => {
    panel.hidden = false;
    launcher.hidden = true;
    updateActiveFromScroll();
  });

  document.addEventListener("scroll", updateActiveFromScroll, true);
  window.addEventListener("resize", updateActiveFromScroll, { passive: true });

  const observer = new MutationObserver(scheduleRefresh);
  observer.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true
  });

  refresh();
})();
