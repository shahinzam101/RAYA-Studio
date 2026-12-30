export const VIEW_ORDER = [
    "home",
    "live",
    "graphics",
    "projects",
    "media",
    "outputs",
    "settings",
];
export function installGlobalShortcuts(handlers) {
    const onKeyDown = (event) => {
        if (event.isComposing)
            return;
        const mod = event.ctrlKey || event.metaKey;
        const target = event.target;
        const inEditable = !!target?.closest?.("input, textarea, select, [contenteditable='true']");
        const keyLower = event.key.toLowerCase();
        if (event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && event.key === "Backspace") {
            event.preventDefault();
            if (!event.repeat)
                handlers.clearAll();
            return;
        }
        if (mod && !event.altKey && !event.shiftKey && keyLower === "k") {
            event.preventDefault();
            if (!event.repeat)
                handlers.openPalette();
            return;
        }
        if (mod && !event.altKey && !event.shiftKey && keyLower === "s") {
            event.preventDefault();
            if (!event.repeat)
                handlers.saveProject();
            return;
        }
        if (mod && !event.altKey && !event.shiftKey && (keyLower === "b" || event.key === "\\")) {
            event.preventDefault();
            if (!event.repeat)
                handlers.toggleRail();
            return;
        }
        if ((mod || event.altKey) && !event.shiftKey && /^[1-7]$/.test(event.key)) {
            const idx = Number(event.key) - 1;
            const dest = VIEW_ORDER[idx];
            if (dest) {
                event.preventDefault();
                if (!event.repeat)
                    handlers.navigate(dest);
                return;
            }
        }
        if (event.repeat || mod || event.altKey)
            return;
        if (event.defaultPrevented || handlers.hasBlockingOverlay())
            return;
        if (inEditable) {
            if (event.key === "Escape" && target instanceof HTMLElement) {
                event.preventDefault();
                target.blur();
            }
            return;
        }
        if (!handlers.isLiveView())
            return;
        if (event.key === "Escape") {
            event.preventDefault();
            handlers.clearAll();
            return;
        }
        handlers.triggerLiveHotkey(keyLower, event);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
}
