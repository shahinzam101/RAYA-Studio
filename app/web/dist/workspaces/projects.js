import { exportProjectUrl } from "../../api.js";
import { normalizePersianSearch } from "../../form-primitives.js";
import { icon } from "../../studio-ui.js";
import { formatDate, t } from "../i18n.js";
export function createProjectsWorkspace(deps) {
    const { root, store } = deps;
    let search = "";
    let showArchived = false;
    let renamingId = "";
    const activateWithGuard = async (proj) => {
        if (proj.id === store.getActiveProjectId())
            return;
        if (store.hasLiveOutput()) {
            const en = document.documentElement.lang === "en";
            const ok = await deps.confirm(en ? "Switch On-Air Project" : "تغییر پروژهٔ روی آنتن", en
                ? `Graphics or timers are currently active. Activating “${proj.name}” will clear the live output and pause automation. Continue?`
                : `در حال حاضر گرافیک یا تایمر روی خروجی OBS فعال است. برای فعال‌سازی «${proj.name}»، خروجی فعلی پاک شده و نمایش خودکار متوقف می‌شود. ادامه می‌دهید؟`);
            if (!ok)
                return;
        }
        await store.activateProject(proj.id, { clearActive: store.hasLiveOutput(), confirm: true });
        render();
    };
    const openProjectContext = (x, y, proj) => {
        const isActive = proj.id === store.getActiveProjectId();
        const busy = store.isSaving();
        deps.showContextMenu(x, y, [
            {
                label: t("projects.editLayout"),
                iconName: "design",
                disabled: busy,
                onSelect: () => deps.onEditInGraphics(proj.id),
            },
            {
                label: t("projects.editContent"),
                iconName: "edit",
                disabled: busy,
                onSelect: () => deps.onEditContent(proj.id),
            },
            {
                label: t("projects.activateLive"),
                iconName: "live",
                disabled: busy || isActive,
                onSelect: () => activateWithGuard(proj),
            },
            { separator: true },
            {
                label: t("common.rename"),
                iconName: "edit",
                disabled: busy,
                onSelect: () => {
                    renamingId = proj.id;
                    render();
                },
            },
            {
                label: t("common.duplicate"),
                iconName: "copy",
                disabled: busy,
                onSelect: async () => {
                    await store.duplicateProject(proj.id);
                    render();
                },
            },
            {
                label: proj.archived ? t("common.unarchive") : t("common.archive"),
                iconName: "archive",
                disabled: busy || isActive,
                onSelect: async () => {
                    await store.archiveProject(proj.id, !proj.archived);
                    render();
                },
            },
            {
                label: t("projects.exportJson"),
                iconName: "download",
                onSelect: () => void triggerExport(proj.id, "json"),
            },
            {
                label: t("projects.exportZip"),
                iconName: "download",
                onSelect: () => void triggerExport(proj.id, "zip"),
            },
            { separator: true },
            {
                label: t("common.delete"),
                iconName: "trash",
                danger: true,
                disabled: busy || isActive,
                onSelect: async () => {
                    const ok = await deps.confirm(t("common.delete"), document.documentElement.lang === "en"
                        ? `Delete project “${proj.name}”?`
                        : `پروژهٔ «${proj.name}» و تنظیمات آن حذف شود؟`);
                    if (ok) {
                        await store.removeProject(proj.id);
                        render();
                    }
                },
            },
        ]);
    };
    const triggerExport = async (id, format) => {
        if (deps.bridge.isDesktop) {
            try {
                const out = await deps.bridge.exportProjectToFile(id, format);
                if (out)
                    deps.notify(t("projects.exportedTo", { path: out }));
                return;
            }
            catch (err) {
                deps.notify(err.message, true);
                return;
            }
        }
        const link = document.createElement("a");
        link.href = exportProjectUrl(id, format);
        link.download = "";
        link.click();
    };
    const header = document.createElement("header");
    header.className = "ws-header";
    const hCopy = document.createElement("div");
    const hTitle = document.createElement("h1");
    const hSub = document.createElement("p");
    hCopy.append(hTitle, hSub);
    header.append(hCopy);
    const toolbar = document.createElement("div");
    toolbar.className = "ws-toolbar";
    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.className = "ws-search";
    searchInput.addEventListener("input", () => {
        search = searchInput.value;
        renderRows();
    });
    const archivedWrap = document.createElement("label");
    archivedWrap.className = "switch-label";
    const archivedCheck = document.createElement("input");
    archivedCheck.type = "checkbox";
    archivedCheck.addEventListener("change", () => {
        showArchived = archivedCheck.checked;
        renderRows();
    });
    const archivedText = document.createElement("span");
    archivedWrap.append(archivedCheck, archivedText);
    const importLabel = document.createElement("label");
    importLabel.className = "file-button";
    const importIcon = icon("upload");
    const importText = document.createElement("span");
    const importInput = document.createElement("input");
    importInput.type = "file";
    importInput.accept = ".json,.zip,application/json,application/zip";
    importInput.addEventListener("change", async () => {
        const file = importInput.files?.[0];
        importInput.value = "";
        if (!file)
            return;
        await store.importProjectFile(file);
        render();
    });
    importLabel.append(importIcon, importText, importInput);
    toolbar.append(searchInput, archivedWrap, importLabel);
    const listPanel = document.createElement("section");
    listPanel.className = "ws-section";
    const listContainer = document.createElement("div");
    listContainer.className = "ws-table";
    listPanel.append(listContainer);
    const createPanel = document.createElement("section");
    createPanel.className = "ws-section settings-group";
    const createHeading = document.createElement("h2");
    createHeading.className = "settings-group-head";
    const createInner = document.createElement("div");
    createInner.className = "settings-panel-inner";
    const createRow = document.createElement("div");
    createRow.className = "profile-create-row";
    const nameField = document.createElement("label");
    nameField.className = "field";
    const nameLabel = document.createElement("span");
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.maxLength = 120;
    nameField.append(nameLabel, nameInput);
    const profField = document.createElement("label");
    profField.className = "field";
    const profLabel = document.createElement("span");
    const profSelect = document.createElement("select");
    profField.append(profLabel, profSelect);
    const createBtn = document.createElement("button");
    createBtn.type = "button";
    createBtn.className = "primary";
    createBtn.append(icon("plus"));
    const createBtnText = document.createElement("span");
    createBtn.append(createBtnText);
    const submitCreateProject = async () => {
        const name = nameInput.value.trim();
        if (!name) {
            nameInput.focus();
            deps.notify(document.documentElement.lang === "en" ? "Enter a project name." : "نام پروژهٔ جدید را وارد کنید.", true);
            return;
        }
        const ok = await store.createNewProject({ name, profileId: profSelect.value || "blank-studio" });
        if (ok) {
            nameInput.value = "";
            showLibrary(true);
            render();
        }
    };
    createBtn.addEventListener("click", () => void submitCreateProject());
    nameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            void submitCreateProject();
        }
    });
    createRow.append(nameField, profField, createBtn);
    const profilesGrid = document.createElement("div");
    profilesGrid.className = "projects-profiles-grid";
    createInner.append(createRow, profilesGrid);
    createPanel.append(createHeading, createInner);
    const saveProfPanel = document.createElement("section");
    saveProfPanel.className = "ws-section settings-group";
    const saveProfHeading = document.createElement("h2");
    saveProfHeading.className = "settings-group-head";
    const saveProfInner = document.createElement("div");
    saveProfInner.className = "settings-panel-inner";
    const saveProfRow = document.createElement("div");
    saveProfRow.className = "profile-save-form";
    const spNameField = document.createElement("label");
    spNameField.className = "field";
    const spNameLabel = document.createElement("span");
    const spNameInput = document.createElement("input");
    spNameInput.type = "text";
    spNameInput.maxLength = 80;
    spNameField.append(spNameLabel, spNameInput);
    const spDescField = document.createElement("label");
    spDescField.className = "field";
    const spDescLabel = document.createElement("span");
    const spDescInput = document.createElement("input");
    spDescInput.type = "text";
    spDescInput.maxLength = 160;
    spDescField.append(spDescLabel, spDescInput);
    const spBtn = document.createElement("button");
    spBtn.type = "button";
    spBtn.append(icon("stack"));
    const spBtnText = document.createElement("span");
    spBtn.append(spBtnText);
    const submitSaveProfile = async () => {
        const projectId = store.getEditingProjectId() || store.getActiveProjectId();
        const name = spNameInput.value.trim();
        if (!projectId || !name) {
            spNameInput.focus();
            deps.notify(document.documentElement.lang === "en" ? "Enter a profile name." : "نام قالب را وارد کنید.", true);
            return;
        }
        const ok = await store.saveAsProfile({ projectId, name, description: spDescInput.value.trim() });
        if (ok) {
            spNameInput.value = "";
            spDescInput.value = "";
            renderProfiles();
        }
    };
    spBtn.addEventListener("click", () => void submitSaveProfile());
    spNameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            void submitSaveProfile();
        }
    });
    spDescInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            void submitSaveProfile();
        }
    });
    saveProfRow.append(spNameField, spDescField, spBtn);
    saveProfInner.append(saveProfRow);
    saveProfPanel.append(saveProfHeading, saveProfInner);
    const tabs = document.createElement("div");
    tabs.className = "workspace-switch";
    const library = document.createElement("button");
    const templates = document.createElement("button");
    tabs.append(library, templates);
    function showLibrary(open) {
        library.setAttribute("aria-pressed", String(open));
        templates.setAttribute("aria-pressed", String(!open));
        toolbar.hidden = listPanel.hidden = !open;
        createPanel.hidden = saveProfPanel.hidden = open;
        root.scrollTop = 0;
    }
    library.onclick = () => showLibrary(true);
    templates.onclick = () => showLibrary(false);
    header.append(tabs);
    root.append(header, toolbar, listPanel, createPanel, saveProfPanel);
    showLibrary(true);
    const renderRows = () => {
        const activeId = store.getActiveProjectId();
        const editingId = store.getEditingProjectId();
        const busy = store.isSaving();
        const needle = normalizePersianSearch(search.trim());
        const rows = [...store.getProjects()]
            .filter((p) => showArchived || !p.archived || p.id === activeId || p.id === editingId)
            .filter((p) => !needle || normalizePersianSearch(`${p.name} ${p.description ?? ""} ${p.id}`).includes(needle))
            .sort((a, b) => {
            if (a.id === activeId)
                return -1;
            if (b.id === activeId)
                return 1;
            return String(b.lastOpenedAt || b.updatedAt || "").localeCompare(String(a.lastOpenedAt || a.updatedAt || ""));
        });
        listContainer.replaceChildren();
        if (!rows.length) {
            const empty = document.createElement("p");
            empty.className = "ws-empty";
            empty.textContent = t("projects.empty");
            listContainer.append(empty);
            return;
        }
        for (const proj of rows) {
            const isActive = proj.id === activeId;
            const isEditing = proj.id === editingId;
            const row = document.createElement("div");
            row.className = `ws-table-row projects-ws-row${isActive ? " is-active" : ""}${isEditing ? " is-editing" : ""}`;
            row.addEventListener("contextmenu", (e) => {
                e.preventDefault();
                openProjectContext(e.clientX, e.clientY, proj);
            });
            const info = document.createElement("div");
            info.className = "projects-ws-name";
            if (renamingId === proj.id) {
                const inp = document.createElement("input");
                inp.type = "text";
                inp.value = proj.name;
                inp.maxLength = 120;
                const commit = async () => {
                    const val = inp.value.trim();
                    renamingId = "";
                    if (val)
                        await store.renameProject(proj.id, val);
                    renderRows();
                };
                inp.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        void commit();
                    }
                    if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        renamingId = "";
                        renderRows();
                    }
                });
                const okBtn = document.createElement("button");
                okBtn.type = "button";
                okBtn.className = "primary";
                okBtn.textContent = t("common.apply");
                okBtn.addEventListener("click", () => void commit());
                const cancelBtn = document.createElement("button");
                cancelBtn.type = "button";
                cancelBtn.className = "text-btn";
                cancelBtn.textContent = t("common.cancel");
                cancelBtn.addEventListener("click", () => { renamingId = ""; renderRows(); });
                info.append(inp, okBtn, cancelBtn);
            }
            else {
                const nameEl = document.createElement("strong");
                nameEl.textContent = proj.name || proj.id;
                info.append(nameEl);
                const badges = document.createElement("span");
                badges.className = "projects-ws-badges";
                if (isActive) {
                    const b = document.createElement("span");
                    b.className = "badge badge-live";
                    b.textContent = store.hasLiveOutput() ? t("project.badgeLive") : t("project.badgeActive");
                    badges.append(b);
                }
                if (isEditing) {
                    const b = document.createElement("span");
                    b.className = "badge badge-preview";
                    b.textContent = t("project.badgeEditing");
                    badges.append(b);
                }
                if (proj.builtInBrand === "i2p") {
                    const b = document.createElement("span");
                    b.className = "badge";
                    b.textContent = "I2P";
                    badges.append(b);
                }
                if (proj.archived) {
                    const b = document.createElement("span");
                    b.className = "badge";
                    b.textContent = t("project.badgeArchived");
                    badges.append(b);
                }
                info.append(badges);
                const meta = document.createElement("span");
                meta.className = "project-meta";
                const dt = formatDate(proj.updatedAt || proj.createdAt);
                meta.textContent = dt ? t("projects.updated", { date: dt }) : "";
                info.append(meta);
            }
            const actions = document.createElement("div");
            actions.className = "projects-ws-actions";
            const makeBtn = (label, fn, cls = "", disabled = false) => {
                const b = document.createElement("button");
                b.type = "button";
                if (cls)
                    b.className = cls;
                b.textContent = label;
                b.disabled = disabled;
                b.addEventListener("click", fn);
                return b;
            };
            actions.append(makeBtn(t("projects.editLayout"), () => void deps.onEditInGraphics(proj.id), "quiet", busy), makeBtn(t("projects.editContent"), () => void deps.onEditContent(proj.id), "text-btn", busy), makeBtn(isActive ? t("projects.activeNow") : t("projects.activateLive"), () => void activateWithGuard(proj), isActive ? "quiet" : "primary", busy || isActive), makeBtn(t("projects.exportZip"), () => void triggerExport(proj.id, "zip"), "quiet"));
            const menu = document.createElement("button");
            menu.className = "project-more";
            menu.textContent = "•••";
            menu.title = document.documentElement.lang === "en" ? "More actions" : "سایر عملیات";
            menu.setAttribute("aria-label", menu.title);
            menu.setAttribute("aria-haspopup", "menu");
            menu.onclick = () => {
                const bounds = menu.getBoundingClientRect();
                openProjectContext(bounds.left, bounds.bottom, proj);
            };
            actions.append(menu);
            const mark = document.createElement("div");
            mark.className = "project-mark";
            mark.append(icon(isActive ? "live" : "folder"));
            row.append(mark, info, actions);
            listContainer.append(row);
        }
    };
    const renderProfiles = () => {
        const profiles = store.getProfiles();
        const busy = store.isSaving();
        const prev = profSelect.value;
        profSelect.replaceChildren();
        for (const prof of profiles) {
            const opt = document.createElement("option");
            opt.value = prof.id;
            opt.textContent = prof.name || prof.id;
            profSelect.append(opt);
        }
        if (profiles.some((p) => p.id === prev))
            profSelect.value = prev;
        profilesGrid.replaceChildren();
        for (const prof of profiles) {
            const card = document.createElement("div");
            card.className = "profile-card";
            const top = document.createElement("div");
            top.className = "profile-card-head";
            const nm = document.createElement("strong");
            nm.textContent = prof.name || prof.id;
            const badge = document.createElement("span");
            badge.className = "badge";
            badge.textContent = prof.builtIn ? t("projects.profileBuiltIn") : t("projects.profileCustom");
            top.append(nm, badge);
            card.append(top);
            if (prof.description) {
                const desc = document.createElement("p");
                desc.textContent = prof.description;
                card.append(desc);
            }
            const act = document.createElement("div");
            act.className = "button-set";
            const useBtn = document.createElement("button");
            useBtn.type = "button";
            useBtn.className = "primary";
            useBtn.disabled = busy;
            useBtn.textContent = t("projects.useProfile");
            useBtn.addEventListener("click", async () => {
                const en = document.documentElement.lang === "en";
                const name = nameInput.value.trim() || `${prof.name} (${en ? "New" : "جدید"})`;
                const ok = await store.createNewProject({ name, profileId: prof.id });
                if (ok) {
                    showLibrary(true);
                    nameInput.value = "";
                    render();
                }
            });
            act.append(useBtn);
            if (!prof.builtIn) {
                const del = document.createElement("button");
                del.type = "button";
                del.className = "danger";
                del.disabled = busy;
                del.textContent = t("projects.deleteProfile");
                del.addEventListener("click", async () => {
                    const ok = await deps.confirm(t("projects.deleteProfile"), prof.name);
                    if (ok) {
                        await store.removeProfile(prof.id);
                        renderProfiles();
                    }
                });
                act.append(del);
            }
            card.append(act);
            profilesGrid.append(card);
        }
    };
    const render = () => {
        if (root.hidden)
            return;
        const en = document.documentElement.lang === "en";
        library.textContent = en ? "Library" : "پروژه‌ها";
        templates.textContent = en ? "New & templates" : "ساخت پروژه و قالب‌ها";
        hTitle.textContent = t("projects.title");
        hSub.textContent = t("projects.subtitle");
        searchInput.placeholder = t("common.search");
        archivedText.textContent = t("projects.showArchived");
        importText.textContent = t("projects.importBundle");
        createHeading.textContent = t("projects.createHeading");
        nameLabel.textContent = t("projects.createName");
        nameInput.placeholder = t("projects.createPlaceholder");
        profLabel.textContent = t("projects.baseProfile");
        createBtnText.textContent = t("projects.createBtn");
        saveProfHeading.textContent = t("projects.saveAsProfile");
        spNameLabel.textContent = t("projects.profileName");
        spDescLabel.textContent = t("projects.profileDesc");
        spBtnText.textContent = t("projects.saveProfileBtn");
        renderRows();
        renderProfiles();
    };
    return {
        render,
        activate() {
            render();
        },
    };
}
