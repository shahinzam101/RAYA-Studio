import { icon } from "../studio-ui.js";
import { t } from "./i18n.js";
const ACCEPTED_EXT = /\.(json|zip|png|jpe?g|webp|svg|woff2|ttf|otf|mp4|mov|mkv|webm|wav|mp3|flac)$/i;
export function installDropzone(bridge, handlers) {
    const overlay = document.createElement("div");
    overlay.className = "dropzone-overlay";
    overlay.hidden = true;
    const card = document.createElement("div");
    card.className = "dropzone-frame";
    card.append(icon("upload"));
    const title = document.createElement("strong");
    const sub = document.createElement("span");
    card.append(title, sub);
    overlay.append(card);
    document.body.append(overlay);
    let depth = 0;
    const show = () => {
        title.textContent = t("drop.title");
        sub.textContent = t("drop.sub");
        overlay.hidden = false;
    };
    const hide = () => {
        depth = 0;
        overlay.hidden = true;
    };
    const hasFiles = (event) => {
        const types = event.dataTransfer?.types;
        return !!types && Array.from(types).includes("Files");
    };
    const onDragEnter = (event) => {
        if (!hasFiles(event))
            return;
        event.preventDefault();
        depth++;
        show();
    };
    const onDragOver = (event) => {
        if (!hasFiles(event))
            return;
        event.preventDefault();
        if (event.dataTransfer)
            event.dataTransfer.dropEffect = "copy";
    };
    const onDragLeave = (event) => {
        if (!hasFiles(event))
            return;
        depth = Math.max(0, depth - 1);
        if (depth === 0)
            hide();
    };
    const onDrop = (event) => {
        if (!hasFiles(event))
            return;
        event.preventDefault();
        hide();
        if (bridge.isDesktop)
            return;
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => ACCEPTED_EXT.test(f.name));
        if (files.length)
            void handlers.onBrowserFiles(files);
    };
    const onKeyDown = (event) => {
        if (event.key === "Escape" && !overlay.hidden)
            hide();
    };
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    window.addEventListener("keydown", onKeyDown);
    const offWails = bridge.onFileDrop(({ paths }) => {
        hide();
        if (paths.length)
            void handlers.onDesktopPaths(paths);
    });
    return () => {
        window.removeEventListener("dragenter", onDragEnter);
        window.removeEventListener("dragover", onDragOver);
        window.removeEventListener("dragleave", onDragLeave);
        window.removeEventListener("drop", onDrop);
        window.removeEventListener("keydown", onKeyDown);
        offWails();
        overlay.remove();
    };
}
