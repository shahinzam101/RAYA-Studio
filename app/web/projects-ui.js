import { icon } from "./studio-ui.js";

function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function btn(text, onClick, className = "", iconName = "") {
  const button = el("button", "", className);
  button.type = "button";
  if (iconName) button.append(icon(iconName));
  if (text) button.append(el("span", text));
  button.addEventListener("click", onClick);
  return button;
}

const isEn = () => document.documentElement.lang === "en";
const tr = (faText, enText) => (isEn() ? enText : faText);

function formatDateFa(iso) {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  try {
    return new Intl.DateTimeFormat(isEn() ? "en-US" : "fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(ms);
  } catch (_) {
    return "";
  }
}

export function createProjectsUI(handlers = {}) {
  const switcher = document.getElementById("project-switcher");
  const switcherName = document.getElementById("project-switcher-name");
  const switcherBadge = document.getElementById("project-switcher-badge");

  const banner = document.getElementById("editing-banner");
  const bannerText = document.getElementById("editing-banner-text");
  const bannerReturn = document.getElementById("editing-return-active");
  const bannerActivate = document.getElementById("editing-activate");

  const dialog = document.getElementById("projects-dialog");
  const closeBtn = document.getElementById("projects-close");
  const projectsList = document.getElementById("projects-list");
  const showArchivedToggle = document.getElementById("projects-show-archived");
  const profilesList = document.getElementById("profiles-list");
  const createNameInput = document.getElementById("project-create-name");
  const profileSelect = document.getElementById("project-create-profile");
  const createBtn = document.getElementById("project-create-btn");
  const importInput = document.getElementById("project-import-input");
  const saveProfileName = document.getElementById("profile-save-name");
  const saveProfileDesc = document.getElementById("profile-save-desc");
  const saveProfileBtn = document.getElementById("profile-save-btn");

  let latest = {
    activeProjectId: "",
    editingProjectId: "",
    projects: [],
    profiles: [],
    hasLiveOutput: false,
    busy: false,
  };
  let renamingId = "";

  const open = () => {
    if (dialog && !dialog.open) {
      renderDialog();
      dialog.showModal();
    }
  };
  const close = () => {
    renamingId = "";
    if (dialog?.open) dialog.close();
  };

  switcher?.addEventListener("click", open);
  closeBtn?.addEventListener("click", close);
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });

  bannerReturn?.addEventListener("click", () => {
    if (latest.activeProjectId) handlers.onSelectEditing?.(latest.activeProjectId);
  });
  bannerActivate?.addEventListener("click", () => {
    if (latest.editingProjectId) activateWithGuard(latest.editingProjectId);
  });

  showArchivedToggle?.addEventListener("change", renderDialog);

  createNameInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); createBtn?.click(); }
  });
  saveProfileName?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); saveProfileBtn?.click(); }
  });
  saveProfileDesc?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); saveProfileBtn?.click(); }
  });

  createBtn?.addEventListener("click", async () => {
    const profileId = profileSelect?.value || "blank-studio";
    const name = createNameInput?.value.trim() || "";
    if (!name) {
      handlers.notify?.(tr("نام پروژهٔ جدید را وارد کنید.", "Enter a project name."), true);
      createNameInput?.focus();
      return;
    }
    const ok = await handlers.onCreateProject?.({ name, profileId });
    if (ok !== false && createNameInput) createNameInput.value = "";
  });

  saveProfileBtn?.addEventListener("click", async () => {
    const targetProjectId = latest.editingProjectId || latest.activeProjectId;
    const name = saveProfileName?.value.trim() || "";
    const description = saveProfileDesc?.value.trim() || "";
    if (!targetProjectId) return;
    if (!name) {
      handlers.notify?.(tr("نام قالب را وارد کنید.", "Enter a profile name."), true);
      saveProfileName?.focus();
      return;
    }
    const ok = await handlers.onSaveProfile?.({ projectId: targetProjectId, name, description });
    if (ok !== false) {
      if (saveProfileName) saveProfileName.value = "";
      if (saveProfileDesc) saveProfileDesc.value = "";
    }
  });

  importInput?.addEventListener("change", async (event) => {
    const [file] = event.target.files ?? [];
    event.target.value = "";
    if (!file) return;
    await handlers.onImportProject?.(file);
  });

  async function activateWithGuard(projectId) {
    if (projectId === latest.activeProjectId) return;
    const target = latest.projects.find((p) => p.id === projectId);
    const label = target?.name || projectId;
    if (latest.hasLiveOutput) {
      const agreed = await handlers.confirm?.(
        tr("تغییر پروژهٔ روی آنتن", "Switch On-Air Project"),
        tr(
          `در حال حاضر گرافیک یا تایمر روی خروجی OBS فعال است. برای فعال‌سازی «${label}»، خروجی فعلی پاک شده و نمایش خودکار متوقف می‌شود. ادامه می‌دهید؟`,
          `Graphics or timers are currently live. Activating “${label}” will clear live output and pause automation. Continue?`,
        )
      );
      if (!agreed) return;
    }
    await handlers.onActivateProject?.(projectId, { clearActive: !!latest.hasLiveOutput, confirm: true });
  }

  function renderHeaderAndBanner() {
    const active = latest.projects.find((p) => p.id === latest.activeProjectId);
    const editing = latest.projects.find((p) => p.id === latest.editingProjectId) ?? active;
    const isSplit = !!active && !!editing && active.id !== editing.id;

    if (switcher) {
      switcher.classList.toggle("is-split", isSplit);
      switcher.disabled = !!latest.busy && !latest.projects.length;
    }
    if (switcherName) switcherName.textContent = editing?.name || active?.name || "پروژهٔ پیش‌فرض";
    if (switcherBadge) {
      const isEn = document.documentElement.lang === "en";
      switcherBadge.textContent = isSplit
        ? (isEn ? "Split Edit" : "ویرایش مجزا")
        : latest.hasLiveOutput
          ? (isEn ? "On Air" : "روی آنتن")
          : (isEn ? "Active" : "فعال");
    }
    if (banner) {
      banner.hidden = !isSplit;
      if (isSplit && bannerText) {
        const isEn = document.documentElement.lang === "en";
        bannerText.textContent = isEn
          ? `Editing “${editing.name}” — live OBS output remains on “${active.name}”.`
          : `در حال ویرایش «${editing.name}» — خروجی زندهٔ OBS همچنان روی «${active.name}» است.`;
      }
      if (bannerReturn) bannerReturn.disabled = !!latest.busy;
      if (bannerActivate) bannerActivate.disabled = !!latest.busy;
    }
  }

  function renderDialog() {
    if (!projectsList || !profilesList) return;
    const titleEl = document.getElementById("projects-dialog-title");
    if (titleEl) titleEl.textContent = tr("مدیریت پروژه‌ها و قالب‌ها", "Projects & Profiles");
    if (closeBtn) closeBtn.textContent = tr("بستن", "Close");
    const includeArchived = !!showArchivedToggle?.checked;
    const sortedProjects = [...latest.projects]
      .filter((p) => includeArchived || !p.archived || p.id === latest.activeProjectId || p.id === latest.editingProjectId)
      .sort((a, b) => {
        if (a.id === latest.activeProjectId) return -1;
        if (b.id === latest.activeProjectId) return 1;
        return String(b.lastOpenedAt || b.updatedAt || "").localeCompare(String(a.lastOpenedAt || a.updatedAt || ""));
      });

    projectsList.replaceChildren();
    if (!sortedProjects.length) {
      projectsList.append(el("p", tr("پروژه‌ای برای نمایش وجود ندارد.", "No projects available."), "project-meta"));
    }

    for (const proj of sortedProjects) {
      const isActive = proj.id === latest.activeProjectId;
      const isEditing = proj.id === latest.editingProjectId;
      const card = el("div", "", `project-card${isActive ? " is-active" : ""}${isEditing ? " is-editing" : ""}`);

      const top = el("div", "", "project-card-top");
      const titleWrap = el("div", "", "project-card-title");
      titleWrap.append(el("strong", proj.name || proj.id));
      const badges = el("div", "", "project-badges");
      if (isActive) badges.append(el("span", latest.hasLiveOutput ? tr("روی آنتن", "On Air") : tr("پروژهٔ فعال", "Active"), "project-badge live"));
      if (isEditing) badges.append(el("span", tr("در حال ویرایش", "Editing"), "project-badge edit"));
      if (proj.builtInBrand === "i2p") badges.append(el("span", "I2P", "project-badge"));
      if (proj.archived) badges.append(el("span", tr("بایگانی", "Archived"), "project-badge"));
      titleWrap.append(badges);

      const stamp = formatDateFa(proj.updatedAt || proj.createdAt);
      const meta = el("span", stamp ? `${tr("به‌روزرسانی:", "Updated:")} ${stamp}` : "", "project-meta");
      top.append(titleWrap, meta);
      card.append(top);

      if (renamingId === proj.id) {
        const row = el("div", "", "project-rename-row");
        const input = el("input");
        input.type = "text";
        input.value = proj.name || "";
        input.maxLength = 120;
        input.ariaLabel = tr("نام جدید پروژه", "New project name");
        const commitRename = async () => {
          const nextName = input.value.trim();
          if (!nextName) return;
          renamingId = "";
          await handlers.onRenameProject?.(proj.id, nextName);
        };
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); commitRename(); }
          if (e.key === "Escape") { e.preventDefault(); renamingId = ""; renderDialog(); }
        });
        row.append(
          input,
          btn(tr("ثبت", "Apply"), commitRename, "primary", "check"),
          btn(tr("لغو", "Cancel"), () => { renamingId = ""; renderDialog(); }, "text-btn")
        );
        card.append(row);
      }

      const actions = el("div", "", "project-actions");
      const editBtn = btn(isEditing ? tr("در حال ویرایش", "Editing") : tr("ویرایش و چیدمان", "Edit & Layout"), () => {
        handlers.onSelectEditing?.(proj.id);
        close();
      }, isEditing ? "quiet" : "", "edit");
      editBtn.disabled = latest.busy || isEditing;

      const activateBtn = btn(isActive ? tr("فعال است", "Active") : tr("فعال‌سازی برای پخش", "Activate for Live"), () => activateWithGuard(proj.id), isActive ? "quiet" : "primary", "live");
      activateBtn.disabled = latest.busy || isActive;

      const renameBtn = btn(tr("تغییر نام", "Rename"), () => {
        renamingId = proj.id;
        renderDialog();
      }, "", "");
      renameBtn.disabled = latest.busy;

      const dupBtn = btn(tr("کپی", "Duplicate"), () => handlers.onDuplicateProject?.(proj.id), "", "copy");
      dupBtn.disabled = latest.busy;

      const archiveBtn = btn(proj.archived ? tr("خروج از بایگانی", "Unarchive") : tr("بایگانی", "Archive"), () => handlers.onArchiveProject?.(proj.id, !proj.archived), "", "archive");
      archiveBtn.disabled = latest.busy || isActive;

      const exportJsonBtn = btn(tr("خروجی JSON", "Export JSON"), () => handlers.onExportProject?.(proj.id, "json"), "", "download");
      const exportZipBtn = btn(tr("خروجی ZIP", "Export ZIP"), () => handlers.onExportProject?.(proj.id, "zip"), "", "download");

      const deleteBtn = btn(tr("حذف", "Delete"), async () => {
        if (isActive) return;
        const ok = await handlers.confirm?.(tr("حذف پروژه", "Delete Project"), tr(`پروژهٔ «${proj.name}» و تنظیمات آن حذف شود؟`, `Delete project “${proj.name}”?`));
        if (ok) await handlers.onDeleteProject?.(proj.id);
      }, "danger", "trash");
      deleteBtn.disabled = latest.busy || isActive;

      actions.append(editBtn, activateBtn, renameBtn, dupBtn, archiveBtn, exportJsonBtn, exportZipBtn, deleteBtn);
      card.append(actions);
      projectsList.append(card);
    }

    if (profileSelect) {
      const prev = profileSelect.value;
      profileSelect.replaceChildren();
      for (const prof of latest.profiles) {
        const opt = el("option", prof.name || prof.id);
        opt.value = prof.id;
        profileSelect.append(opt);
      }
      if (latest.profiles.some((p) => p.id === prev)) profileSelect.value = prev;
    }

    profilesList.replaceChildren();
    for (const prof of latest.profiles) {
      const card = el("div", "", "profile-card");
      const head = el("div", "", "profile-card-head");
      head.append(
        el("strong", prof.name || prof.id),
        el("span", prof.builtIn ? tr("قالب سیستم", "Built-in Profile") : tr("قالب سفارشی", "Custom Profile"), "project-badge")
      );
      card.append(head);
      if (prof.description) card.append(el("p", prof.description));
      const row = el("div", "", "project-actions");
      const useBtn = btn(tr("ساخت پروژه از این قالب", "Create from Profile"), async () => {
        const proposed = createNameInput?.value.trim() || `${prof.name} ${tr("(جدید)", "(New)")}`;
        const ok = await handlers.onCreateProject?.({ name: proposed, profileId: prof.id });
        if (ok !== false && createNameInput) createNameInput.value = "";
      }, "primary", "plus");
      useBtn.disabled = latest.busy;
      row.append(useBtn);
      if (!prof.builtIn) {
        const delProf = btn(tr("حذف قالب", "Delete Profile"), async () => {
          const ok = await handlers.confirm?.(tr("حذف قالب", "Delete Profile"), tr(`قالب «${prof.name}» حذف شود؟`, `Delete profile “${prof.name}”?`));
          if (ok) await handlers.onDeleteProfile?.(prof.id);
        }, "danger", "trash");
        delProf.disabled = latest.busy;
        row.append(delProf);
      }
      card.append(row);
      profilesList.append(card);
    }

    if (createBtn) createBtn.disabled = latest.busy;
    if (saveProfileBtn) saveProfileBtn.disabled = latest.busy || !latest.projects.length;
  }

  return {
    update(next = {}) {
      latest = { ...latest, ...next };
      renderHeaderAndBanner();
      if (dialog?.open) renderDialog();
    },
    relocalize() {
      renderHeaderAndBanner();
      const titleEl = document.getElementById("projects-dialog-title");
      if (titleEl) titleEl.textContent = tr("مدیریت پروژه‌ها و قالب‌ها", "Projects & Profiles");
      if (closeBtn) closeBtn.textContent = tr("بستن", "Close");
      if (dialog?.open) renderDialog();
    },
    open,
    close,
  };
}
