import { normalizePersianSearch } from "../form-primitives.js";
import { icon } from "../studio-ui.js";
import { t } from "./i18n.js";
export function createCommandPalette(getCommands, onExecuted) {
    const scrim = document.createElement("div");
    scrim.className = "cmd-backdrop";
    scrim.hidden = true;
    scrim.setAttribute("role", "presentation");
    const panel = document.createElement("div");
    panel.className = "cmd-palette";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "Command Palette");
    const searchWrap = document.createElement("div");
    searchWrap.className = "cmd-input-row";
    searchWrap.append(icon("search"));
    const input = document.createElement("input");
    input.type = "search";
    input.className = "cmd-input";
    input.autocomplete = "off";
    input.spellcheck = false;
    searchWrap.append(input);
    const list = document.createElement("div");
    list.className = "cmd-list";
    list.setAttribute("role", "listbox");
    const footer = document.createElement("div");
    footer.className = "cmd-footer";
    panel.append(searchWrap, list, footer);
    scrim.append(panel);
    document.body.append(scrim);
    let openState = false;
    let allCommands = [];
    let filtered = [];
    let activeIndex = 0;
    let returnFocus = null;
    const renderList = () => {
        const query = normalizePersianSearch(input.value.trim());
        filtered = query
            ? allCommands.filter((cmd) => {
                const hay = normalizePersianSearch(`${cmd.label} ${cmd.group} ${cmd.keywords ?? ""} ${cmd.shortcut ?? ""}`);
                return hay.includes(query);
            })
            : allCommands;
        if (activeIndex >= filtered.length)
            activeIndex = Math.max(0, filtered.length - 1);
        list.replaceChildren();
        if (!filtered.length) {
            const empty = document.createElement("div");
            empty.className = "cmd-empty";
            empty.textContent = t("palette.empty");
            list.append(empty);
            return;
        }
        let lastGroup = "";
        filtered.forEach((cmd, idx) => {
            if (!query && cmd.group !== lastGroup) {
                lastGroup = cmd.group;
                const head = document.createElement("div");
                head.className = "cmd-group-label";
                head.textContent = lastGroup;
                list.append(head);
            }
            const row = document.createElement("button");
            row.type = "button";
            row.className = `cmd-item${idx === activeIndex ? " is-active" : ""}${cmd.danger ? " is-danger" : ""}`;
            row.setAttribute("role", "option");
            row.setAttribute("aria-selected", String(idx === activeIndex));
            row.dataset.index = String(idx);
            if (cmd.iconName)
                row.append(icon(cmd.iconName));
            const label = document.createElement("span");
            label.className = "cmd-item-label";
            label.textContent = cmd.label;
            row.append(label);
            if (cmd.shortcut) {
                const kbd = document.createElement("kbd");
                kbd.className = "shortcut cmd-item-hint";
                kbd.dir = "ltr";
                kbd.textContent = cmd.shortcut;
                row.append(kbd);
            }
            row.addEventListener("pointerenter", () => {
                if (activeIndex !== idx) {
                    activeIndex = idx;
                    syncActiveClass();
                }
            });
            row.addEventListener("click", () => execute(idx));
            list.append(row);
        });
        scrollActiveIntoView();
    };
    const syncActiveClass = () => {
        for (const btn of list.querySelectorAll(".cmd-item")) {
            const active = Number(btn.dataset.index) === activeIndex;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-selected", String(active));
        }
        scrollActiveIntoView();
    };
    const scrollActiveIntoView = () => {
        const active = list.querySelector(".cmd-item.is-active");
        active?.scrollIntoView({ block: "nearest" });
    };
    const execute = (idx) => {
        const cmd = filtered[idx];
        if (!cmd)
            return;
        close();
        onExecuted?.(cmd.id);
        void cmd.run();
    };
    const open = () => {
        if (openState) {
            input.focus();
            input.select();
            return;
        }
        returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        allCommands = getCommands();
        input.value = "";
        input.placeholder = t("palette.placeholder");
        footer.textContent = t("palette.hint");
        activeIndex = 0;
        openState = true;
        scrim.hidden = false;
        renderList();
        window.requestAnimationFrame(() => input.focus());
    };
    const close = () => {
        if (!openState)
            return;
        openState = false;
        scrim.hidden = true;
        if (returnFocus?.isConnected)
            returnFocus.focus();
        returnFocus = null;
    };
    input.addEventListener("input", () => {
        activeIndex = 0;
        renderList();
    });
    panel.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            close();
            return;
        }
        if (event.key === "ArrowDown") {
            event.preventDefault();
            if (filtered.length) {
                activeIndex = (activeIndex + 1) % filtered.length;
                syncActiveClass();
            }
            return;
        }
        if (event.key === "ArrowUp") {
            event.preventDefault();
            if (filtered.length) {
                activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
                syncActiveClass();
            }
            return;
        }
        if (event.key === "Enter") {
            event.preventDefault();
            execute(activeIndex);
        }
    });
    scrim.addEventListener("pointerdown", (event) => {
        if (event.target === scrim)
            close();
    });
    return {
        open,
        close,
        toggle: () => (openState ? close() : open()),
        isOpen: () => openState,
    };
}
