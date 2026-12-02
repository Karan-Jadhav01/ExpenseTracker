/* =============================================================
   profile.js — Profile page: view, edit and avatar upload.
   All reads and writes go through App.Auth / App.Database; the
   signed-in user's UUID is always the id used for updates.
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  const GENDERS = ["Male", "Female", "Other", "Prefer not to say"];
  const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

  let editing = false;
  let busy = false;
  let baseline = null;

  function el(id) {
    return document.getElementById(id);
  }

  function snapshot(profile) {
    return {
      fullName: (profile && profile.fullName) || "",
      phoneNumber: (profile && profile.phoneNumber) || "",
      dateOfBirth: (profile && profile.dateOfBirth) || "",
      gender: (profile && profile.gender) || ""
    };
  }

  function setStatus(message, kind) {
    const node = el("profileStatus");
    if (!node) return;
    node.textContent = message || "";
    node.classList.toggle("is-success", kind === "success");
    node.classList.toggle("is-error", kind === "error");
    node.hidden = !message;
  }

  function setFieldError(inputId, message) {
    const target = document.querySelector('[data-error-for="' + inputId + '"]');
    if (target) target.textContent = message;
    return !message;
  }

  function clearErrors() {
    const form = el("profileForm");
    if (!form) return;
    form.querySelectorAll("[data-error-for]").forEach(function (node) { node.textContent = ""; });
  }

  function formValues() {
    return {
      fullName: (el("profileFullNameInput")?.value || "").trim(),
      phoneNumber: (el("profilePhoneInput")?.value || "").trim(),
      dateOfBirth: (el("profileDobInput")?.value || "").trim(),
      gender: (el("profileGenderInput")?.value || "").trim()
    };
  }

  function validate(values) {
    let valid = true;
    valid = setFieldError("profileFullNameInput",
      values.fullName.length >= 2 && values.fullName.length <= 60
        ? "" : "Enter your full name (2–60 characters).") && valid;
    valid = setFieldError("profilePhoneInput",
      U.isValidPhone(values.phoneNumber) ? "" : "Enter a valid phone number.") && valid;
    valid = setFieldError("profileDobInput",
      U.isValidDateOfBirth(values.dateOfBirth) ? "" : "Enter a valid date of birth.") && valid;
    valid = setFieldError("profileGenderInput",
      GENDERS.indexOf(values.gender) >= 0 ? "" : "Choose a gender option.") && valid;
    return valid;
  }

  function isUnchanged(values) {
    if (!baseline) return false;
    return ["fullName", "phoneNumber", "dateOfBirth", "gender"].every(function (key) {
      return String(values[key] || "") === String(baseline[key] || "");
    });
  }

  function formatCreatedAt(value) {
    const date = String(value || "").slice(0, 10);
    return U.isValidDate(date) ? U.formatDate(date) : "—";
  }

  function renderAvatar(profile) {
    const img = el("profileAvatar");
    const initials = el("profileAvatarInitials");
    const hint = el("avatarHint");
    const name = (profile && profile.fullName) || (App.Auth.getUser()?.email || "User");
    const url = (profile && profile.avatarUrl) || "";

    if (initials) {
      U.setText("profileAvatarInitials", U.initials(name));
      initials.hidden = Boolean(url);
    }
    if (img) {
      img.onload = function () {
        if (initials) initials.hidden = true;
        img.hidden = false;
      };
      img.onerror = function () {
        img.hidden = true;
        if (initials) initials.hidden = false;
      };
      if (url) {
        if (img.getAttribute("src") !== url) img.src = url;
        img.alt = name + "'s profile picture";
        img.hidden = false;
      } else {
        img.removeAttribute("src");
        img.alt = "";
        img.hidden = true;
      }
    }
    U.setText("avatarHint", url
      ? "Photo uploaded. Choose a new image to replace it."
      : "No photo uploaded yet.");
  }

  function fillForm(profile) {
    const values = snapshot(profile);
    if (el("profileFullNameInput")) el("profileFullNameInput").value = values.fullName;
    if (el("profilePhoneInput")) el("profilePhoneInput").value = values.phoneNumber;
    if (el("profileDobInput")) el("profileDobInput").value = values.dateOfBirth;
    if (el("profileGenderInput")) el("profileGenderInput").value = values.gender;
    if (el("profileEmailInput")) {
      el("profileEmailInput").value = (profile && profile.email) ||
        (App.Auth.getUser()?.email || "");
    }
  }

  function setEditing(next) {
    editing = Boolean(next);
    const form = el("profileForm");
    const details = el("profileDetails");
    if (form) form.hidden = !editing;
    if (details) details.hidden = editing;

    const editBtn = el("editProfileBtn");
    const saveBtn = el("saveProfileBtn");
    const cancelBtn = el("cancelProfileBtn");
    const avatarBtn = el("changeAvatarBtn");
    if (editBtn) editBtn.hidden = editing;
    if (saveBtn) saveBtn.hidden = !editing;
    if (cancelBtn) cancelBtn.hidden = !editing;
    if (avatarBtn) avatarBtn.hidden = !editing;

    clearErrors();
    setStatus("");

    const profile = App.Auth.getProfile();
    if (editing) {
      baseline = snapshot(profile);
      fillForm(profile);
      if (el("profileFullNameInput")) el("profileFullNameInput").focus();
    } else {
      render();
    }
  }

  function setBusy(next, label) {
    busy = Boolean(next);
    const ids = ["editProfileBtn", "saveProfileBtn", "cancelProfileBtn", "changeAvatarBtn",
      "profileFullNameInput", "profilePhoneInput", "profileDobInput", "profileGenderInput"];
    ids.forEach(function (id) {
      const node = el(id);
      if (node) node.disabled = busy;
    });
    const saveBtn = el("saveProfileBtn");
    if (saveBtn) saveBtn.textContent = busy ? (label || "Saving…") : "Save Changes";
  }

  async function saveProfile() {
    if (busy || !editing) return;
    const user = App.Auth.getUser();
    if (!user) {
      App.UI.toast("Your session has ended. Please sign in again.", "error");
      return;
    }

    const values = formValues();
    if (!validate(values)) {
      setStatus("Please correct the highlighted fields.", "error");
      return;
    }
    if (isUnchanged(values)) {
      setStatus("No changes to save.", "error");
      App.UI.toast("No changes to save.", "error");
      return;
    }

    setBusy(true, "Saving…");
    setStatus("Saving your profile…");
    try {
      const updated = await App.Database.updateProfile(user.id, {
        fullName: values.fullName,
        phoneNumber: values.phoneNumber,
        dateOfBirth: values.dateOfBirth,
        gender: values.gender
      });
      App.Auth.setProfile(updated);
      baseline = snapshot(updated);
      setEditing(false);
      App.UI.toast("Profile updated successfully.", "success");
      App.refresh();
    } catch (error) {
      const message = error && error.message ? error.message : "Could not save your profile.";
      setStatus(message, "error");
      App.UI.toast(message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function uploadAvatar(file) {
    if (busy || !file || !editing) return;
    if (AVATAR_TYPES.indexOf(file.type) < 0) {
      App.UI.toast("Choose a JPG, PNG, WebP or GIF image.", "error");
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      App.UI.toast("Profile pictures must be 2 MB or smaller.", "error");
      return;
    }
    const user = App.Auth.getUser();
    if (!user) {
      App.UI.toast("Your session has ended. Please sign in again.", "error");
      return;
    }
    const current = App.Auth.getProfile();
    const previousUrl = current && current.avatarUrl ? current.avatarUrl : "";

    setBusy(true, "Uploading…");
    setStatus("Uploading your profile picture…");
    try {
      const result = await App.Database.uploadAvatar(user.id, file, previousUrl);
      App.Auth.setProfile(result.profile);
      render();
      setStatus("Profile picture updated.", "success");
      App.UI.toast("Profile picture updated.", "success");
    } catch (error) {
      const message = error && error.message ? error.message : "Could not upload your profile picture.";
      setStatus(message, "error");
      App.UI.toast(message, "error");
    } finally {
      const input = el("avatarInput");
      if (input) input.value = "";
      setBusy(false);
    }
  }

  function render() {
    const profile = App.Auth.getProfile();
    const user = App.Auth.getUser();
    if (!profile) {
      U.setText("profileFullName", "Loading profile…");
      U.setText("profileEmail", "—");
      U.setText("profilePhone", "—");
      U.setText("profileDob", "—");
      U.setText("profileGender", "—");
      U.setText("profileCreatedAt", "—");
      renderAvatar(null);
      return;
    }

    if (!editing) {
      baseline = snapshot(profile);
      U.setText("profileFullName", profile.fullName || "—");
      U.setText("profileEmail", profile.email || (user && user.email) || "—");
      U.setText("profilePhone", profile.phoneNumber || "Not set");
      U.setText("profileDob", profile.dateOfBirth ? U.formatDate(profile.dateOfBirth) : "Not set");
      U.setText("profileGender", profile.gender || "Not set");
      U.setText("profileCreatedAt", formatCreatedAt(profile.createdAt));
      U.setText("profileSummary", user && user.email ? "Signed in as " + user.email : "Your account details");
      fillForm(profile);
    }
    renderAvatar(profile);
  }

  function init() {
    el("editProfileBtn")?.addEventListener("click", function () { setEditing(true); });
    el("cancelProfileBtn")?.addEventListener("click", function () { setEditing(false); });
    el("saveProfileBtn")?.addEventListener("click", saveProfile);
    el("profileForm")?.addEventListener("submit", function (event) {
      event.preventDefault();
      saveProfile();
    });
    el("changeAvatarBtn")?.addEventListener("click", function () {
      const input = el("avatarInput");
      if (input && !busy) input.click();
    });
    el("avatarInput")?.addEventListener("change", function (event) {
      const files = event.target.files;
      uploadAvatar(files && files[0]);
    });
    render();
  }

  App.Profile = {
    init: init,
    render: render
  };
})(window.App = window.App || {});
