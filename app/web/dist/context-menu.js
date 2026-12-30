import { icon } from "../studio-ui.js";
export function createContextMenu() {
    const menu = document.createElement("div");
    menu.className = "context-menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;
    document.body.append(menu);
    let open = false;
    let activeIndex = -1;
    let buttons = [];
    const focusItem = (idx) => {
        if (!buttons.length)
            return;
        const clamped = ((idx % buttons.length) + buttons.length) % buttons.length;
        activeIndex = clamped;
        buttons[clamped]?.focus();
    };
    const close = () => {
        if (!open)
            return;
        open = false;
        menu.hidden = true;
        menu.replaceChildren();
        buttons = [];
        activeIndex = -1;
        document.removeEventListener("pointerdown", onOutside, true);
        window.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("resize", close);
        window.removeEventListener("blur", close);
        window.removeEventListener("scroll", close, true);
    };
    const onOutside = (event) => {
        if (!menu.contains(event.target))
            close();
    };
    const onKeyDown = (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            close();
            return;
        }
        if (event.key === "ArrowDown") {
            event.preventDefault();
            focusItem(activeIndex + 1);
            return;
        }
        if (event.key === "ArrowUp") {
            event.preventDefault();
            focusItem(activeIndex - 1);
            return;
        }
        if (event.key === "Home") {
            event.preventDefault();
            focusItem(0);
            return;
        }
        if (event.key === "End") {
            event.preventDefault();
            focusItem(buttons.length - 1);
        }
    };
    const show = (clientX, clientY, items) => {
        close();
        if (!items.length)
            return;
        menu.replaceChildren();
        buttons = [];
        for (const item of items) {
            if (item.separator) {
                const sep = document.createElement("div");
                sep.className = "context-menu-sep";
                sep.setAttribute("role", "separator");
                menu.append(sep);
                continue;
            }
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `context-menu-item${item.danger ? " is-danger" : ""}`;
            btn.setAttribute("role", "menuitem");
            btn.disabled = !!item.disabled;
            if (item.iconName)
                btn.append(icon(item.iconName));
            const label = document.createElement("span");
            label.className = "context-menu-item-label";
            label.textContent = item.label ?? "";
            btn.append(label);
            if (item.shortcut) {
                const kbd = document.createElement("kbd");
                kbd.className = "context-menu-shortcut shortcut";
                kbd.dir = "ltr";
                kbd.textContent = item.shortcut;
                btn.append(kbd);
            }
            btn.addEventListener("click", () => {
                close();
                if (!item.disabled)
                    void item.onSelect?.();
            });
            menu.append(btn);
            if (!btn.disabled)
                buttons.push(btn);
        }
        menu.style.left = "0px";
        menu.style.top = "0px";
        menu.hidden = false;
        open = true;
        const rect = menu.getBoundingClientRect();
        const isRtl = document.documentElement.dir === "rtl";
        const desiredLeft = isRtl ? clientX - rect.width : clientX;
        const clampedLeft = Math.max(8, Math.min(window.innerWidth - rect.width - 8, desiredLeft));
        const clampedTop = Math.max(8, Math.min(window.innerHeight - rect.height - 8, clientY));
        menu.style.left = `${Math.round(clampedLeft)}px`;
        menu.style.top = `${Math.round(clampedTop)}px`;
        document.addEventListener("pointerdown", onOutside, true);
        window.addEventListener("keydown", onKeyDown, true);
        window.addEventListener("resize", close);
        window.addEventListener("blur", close);
        window.addEventListener("scroll", close, true);
        if (buttons.length)
            focusItem(0);
    };
    return {
        show,
        close,
        isOpen: () => open,
    };
}
