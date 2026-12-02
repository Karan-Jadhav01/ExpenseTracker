/* =============================================================
   categories.js — category list, creation, renaming and deletion
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  const Store = App.Storage;

  function isProtected(category) {
    return Boolean(category && category.name === "Others" && category.type === "Expense");
  }

  function render() {
    const grid = document.getElementById("categoryGrid");
    if (!grid) return;

    const categories = Store.getAllCategories();
    const expenses = Store.getExpenses();
    const counts = {};
    const totals = {};

    expenses.forEach(function (expense) {
      const key = expense.category;
      counts[key] = (counts[key] || 0) + 1;
      totals[key] = (totals[key] || 0) + expense.amount;
    });

    grid.innerHTML = categories.map(function (category) {
      const used = counts[category.id] || 0;
      const spent = totals[category.id] || 0;
      return '<article class="category-card" style="--cat-color:' + U.escapeHtml(category.color) + '">' +
        '<div class="category-card-top">' +
          '<span class="category-swatch"><span class="icon">' + U.icon("tag") + "</span></span>" +
          '<div class="category-actions">' +
            '<button class="icon-btn icon-btn-sm" type="button" data-edit-category="' + U.escapeHtml(category.id) +
              '" aria-label="Edit ' + U.escapeHtml(category.name) + '" title="Edit category">' + U.icon("edit") + "</button>" +
            (isProtected(category) ? "" :
              '<button class="icon-btn icon-btn-sm icon-btn-danger" type="button" data-delete-category="' +
              U.escapeHtml(category.id) + '" aria-label="Delete ' + U.escapeHtml(category.name) +
              '" title="Delete category">' + U.icon("trash") + "</button>") +
          "</div>" +
        "</div>" +
        '<h3>' + U.escapeHtml(category.name) + "</h3>" +
        '<span class="type-badge"' + (category.type === "Income" ? " data-type=income" : "") + ">" +
          U.escapeHtml(category.type) + "</span>" +
        '<p>' + used + " " + U.plural(used, "expense") + " · " + U.money(spent) + "</p>" +
        '<div class="category-meter"><span style="width:' +
          (expenses.length ? Math.round((used / expenses.length) * 100) : 0) + '%"></span></div>' +
        "</article>";
    }).join("");

    const expenseCategories = categories.filter(function (c) { return c.type === "Expense"; }).length;
    U.setText("categorySummary", categories.length + " " + U.plural(categories.length, "category", "categories") +
      " · " + expenseCategories + " for expenses · " + expenses.length + " " + U.plural(expenses.length, "expense") + " organised");
  }

  function openEditDialog(id) {
    const category = Store.getCategory(id);
    if (!category) return;

    App.UI.openModal({
      title: "Edit category",
      subtitle: "Rename this category, change its colour or type.",
      submitLabel: "Save changes",
      body:
        '<div class="form-grid">' +
          '<label class="form-field form-span-2"><span>Category name</span>' +
          '<input type="text" name="name" maxlength="28" value="' + U.escapeHtml(category.name) + '" required />' +
          '<small class="field-error" data-error-for="name"></small></label>' +
          '<label class="form-field"><span>Colour</span><div class="color-row">' +
          '<input type="color" name="color" value="' + U.escapeHtml(category.color) + '" />' +
          '<span class="color-hint">Used in charts and labels.</span></div></label>' +
          '<label class="form-field"><span>Type</span><select name="type">' +
          ["Expense", "Income"].map(function (type) {
            return '<option value="' + type + '"' + (category.type === type ? " selected" : "") + ">" + type + "</option>";
          }).join("") +
          "</select><small class=\"field-error\" data-error-for=\"type\"></small></label>" +
        "</div>",
      onSubmit: async function (form) {
        const nameField = form.elements.name;
        const typeField = form.elements.type;
        const nameError = form.querySelector('[data-error-for="name"]');
        const typeError = form.querySelector('[data-error-for="type"]');
        nameError.textContent = "";
        typeError.textContent = "";

        try {
          const renamed = await Store.renameCategory(id, nameField.value);
          if (!renamed.ok) {
            nameError.textContent = renamed.error;
            nameField.focus();
            return false;
          }
          if (typeField.value !== category.type) {
            const retyped = await Store.updateCategoryType(id, typeField.value);
            if (!retyped.ok) {
              typeError.textContent = retyped.error;
              typeField.focus();
              return false;
            }
          }
          await Store.updateCategoryColor(id, form.elements.color.value);
          App.UI.toast("Category updated.", "success");
          return true;
        } catch (error) {
          App.UI.toast(error && error.message ? error.message : "Could not update the category.", "error");
          return false;
        }
      }
    });
  }

  async function confirmDelete(id) {
    const category = Store.getCategory(id);
    if (!category || isProtected(category)) return;
    const affected = Store.getExpenses().filter(function (e) { return e.category === id; }).length;

    const confirmed = await App.UI.confirm({
      title: "Delete this category?",
      message: '"' + category.name + '" will be removed from your account.' +
        (affected ? " Its " + affected + " " + U.plural(affected, "expense") + " will be moved to Others (the records are kept)." : ""),
      confirmLabel: "Delete category",
      danger: true
    });
    if (!confirmed) return;
    try {
      const result = await Store.deleteCategory(id);
      App.UI.toast(result.ok ? "Category deleted." : result.error, result.ok ? "success" : "error");
    } catch (error) {
      App.UI.toast(error && error.message ? error.message : "Could not delete the category.", "error");
    }
  }

  function init() {
    const grid = document.getElementById("categoryGrid");
    if (grid) {
      grid.addEventListener("click", function (event) {
        const editButton = event.target.closest("[data-edit-category]");
        const deleteButton = event.target.closest("[data-delete-category]");
        if (editButton) openEditDialog(editButton.dataset.editCategory);
        if (deleteButton) confirmDelete(deleteButton.dataset.deleteCategory);
      });
    }

    const form = document.getElementById("addCategoryForm");
    if (form) {
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const nameField = document.getElementById("newCategoryName");
        const colorField = document.getElementById("newCategoryColor");
        const typeField = document.getElementById("newCategoryType");
        const error = document.getElementById("newCategoryNameError");
        const button = form.querySelector('[type="submit"]');
        button.disabled = true;
        try {
          const result = await Store.addCategory(nameField.value, colorField.value, typeField.value);
          if (!result.ok) {
            error.textContent = result.error;
            nameField.focus();
            return;
          }
          error.textContent = "";
          nameField.value = "";
          colorField.value = "#8b5cf6";
          typeField.value = "Expense";
          App.UI.toast('Category "' + result.category.name + '" added.', "success");
        } catch (err) {
          App.UI.toast(err && err.message ? err.message : "Could not add the category.", "error");
        } finally {
          button.disabled = false;
        }
      });
    }
  }

  App.Categories = { init: init, render: render };
})(window.App = window.App || {});
