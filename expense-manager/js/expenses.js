/* =============================================================
   expenses.js — expense CRUD, search, filters and sorting
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  const Store = App.Storage;

  const filters = {
    search: "", category: "", payment: "", from: "", to: "", sort: "date_desc"
  };

  function fieldOptions(items, selected, valueKey, labelKey) {
    return items.map(function (item) {
      const value = valueKey ? item[valueKey] : item;
      const label = labelKey ? item[labelKey] : item;
      return '<option value="' + U.escapeHtml(value) + '"' + (String(value) === String(selected) ? " selected" : "") +
        ">" + U.escapeHtml(label) + "</option>";
    }).join("");
  }

  function openForm(expense) {
    const editing = Boolean(expense);
    const firstCategory = Store.getCategories()[0];
    const data = expense || { title: "", amount: "", category: firstCategory ? firstCategory.id : "", date: U.todayISO(), paymentMethod: "Cash", description: "" };
    const categories = Store.getCategories();

    App.UI.openModal({
      title: editing ? "Edit expense" : "Add a new expense",
      subtitle: editing ? "Update the details below." : "Record what you spent and where it went.",
      submitLabel: editing ? "Save changes" : "Add expense",
      body:
        '<div class="form-grid">' +
          '<label class="form-field form-span-2"><span>Expense title *</span>' +
            '<input type="text" name="title" maxlength="60" placeholder="e.g. Groceries" value="' + U.escapeHtml(data.title) + '" required />' +
            '<small class="field-error" data-error-for="title"></small></label>' +
          '<label class="form-field"><span>Amount *</span><div class="input-prefix"><span>$</span>' +
            '<input type="number" name="amount" min="0.01" step="0.01" placeholder="0.00" value="' + U.escapeHtml(data.amount) + '" required />' +
            '</div><small class="field-error" data-error-for="amount"></small></label>' +
          '<label class="form-field"><span>Date *</span>' +
            '<input type="date" name="date" value="' + U.escapeHtml(data.date) + '" required />' +
            '<small class="field-error" data-error-for="date"></small></label>' +
          '<label class="form-field"><span>Category *</span>' +
            '<select name="category">' + fieldOptions(categories, data.category, "id", "name") + "</select></label>" +
          '<label class="form-field"><span>Payment method *</span>' +
            '<select name="paymentMethod">' + fieldOptions(Store.paymentMethods, data.paymentMethod) + "</select></label>" +
          '<label class="form-field form-span-2"><span>Description <em>(optional)</em></span>' +
            '<textarea name="description" rows="3" maxlength="300" placeholder="Add a note about this expense…">' +
            U.escapeHtml(data.description) + "</textarea></label>" +
        "</div>",
      onSubmit: async function (form) {
        const values = readAndValidate(form);
        if (!values) return false;
        try {
          if (editing) {
            await Store.updateExpense(expense.id, values);
            App.UI.toast("Expense updated.", "success");
          } else {
            await Store.addExpense(values);
            App.UI.toast("Expense added.", "success");
          }
          return true;
        } catch (error) {
          App.UI.toast(error && error.message ? error.message : "Could not save the expense.", "error");
          return false;
        }
      }
    });
  }

  function readAndValidate(form) {
    const values = {
      title: form.elements.title.value.trim(),
      amount: form.elements.amount.value,
      date: form.elements.date.value,
      category: form.elements.category.value,
      paymentMethod: form.elements.paymentMethod.value,
      description: form.elements.description.value.trim()
    };
    const errors = {
      title: values.title ? "" : "Please enter an expense title.",
      amount: "",
      date: U.isValidDate(values.date) ? "" : "Please choose a valid date.",
      category: Store.getCategory(values.category) ? "" : "Please choose a category."
    };
    const amount = Number(values.amount);
    if (values.amount === "" || !isFinite(amount) || amount <= 0) errors.amount = "Enter an amount greater than 0.";
    else if (amount > 1000000000) errors.amount = "That amount is too large.";
    else values.amount = Math.round(amount * 100) / 100;

    let firstInvalid = null;
    Object.keys(errors).forEach(function (key) {
      const target = form.querySelector('[data-error-for="' + key + '"]');
      if (target) target.textContent = errors[key];
      if (errors[key] && !firstInvalid) firstInvalid = key;
    });
    if (firstInvalid) {
      form.elements[firstInvalid].focus();
      return null;
    }
    return values;
  }

  function getFiltered() {
    let rows = Store.getExpenses();
    const query = filters.search.trim().toLowerCase();

    if (query) {
      rows = rows.filter(function (e) {
        return e.title.toLowerCase().indexOf(query) >= 0 || e.description.toLowerCase().indexOf(query) >= 0;
      });
    }
    if (filters.category) rows = rows.filter(function (e) { return e.category === filters.category; });
    if (filters.payment) rows = rows.filter(function (e) { return e.paymentMethod === filters.payment; });
    if (U.isValidDate(filters.from)) rows = rows.filter(function (e) { return e.date >= filters.from; });
    if (U.isValidDate(filters.to)) rows = rows.filter(function (e) { return e.date <= filters.to; });

    const sorters = {
      date_desc: function (a, b) { return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt); },
      date_asc: function (a, b) { return a.date.localeCompare(b.date); },
      amount_desc: function (a, b) { return b.amount - a.amount; },
      amount_asc: function (a, b) { return a.amount - b.amount; },
      title_asc: function (a, b) { return a.title.localeCompare(b.title); }
    };
    return rows.sort(sorters[filters.sort] || sorters.date_desc);
  }

  function rowHtml(expense) {
    const color = Store.categoryColor(expense.category);
    const name = Store.categoryName(expense.category);
    return "<tr>" +
      '<td data-label="Expense"><div class="cell-title">' + U.escapeHtml(expense.title) + "</div>" +
        '<div class="cell-sub">' + (expense.description ? U.escapeHtml(expense.description) : "No description") + "</div></td>" +
      '<td data-label="Category"><span class="pill" style="--pill-color:' + U.escapeHtml(color) + '"><i></i>' +
        U.escapeHtml(name) + "</span></td>" +
      '<td data-label="Payment"><span class="method-badge">' + U.escapeHtml(expense.paymentMethod) + "</span></td>" +
      '<td data-label="Date">' + U.escapeHtml(U.formatDate(expense.date)) + "</td>" +
      '<td data-label="Amount" class="ta-right"><strong class="amount-out">−' + U.money(expense.amount) + "</strong></td>" +
      '<td data-label="Actions" class="ta-right"><div class="row-actions">' +
        '<button class="icon-btn icon-btn-sm" type="button" data-edit="' + U.escapeHtml(expense.id) +
          '" title="Edit expense" aria-label="Edit ' + U.escapeHtml(expense.title) + '">' + U.icon("edit") + "</button>" +
        '<button class="icon-btn icon-btn-sm icon-btn-danger" type="button" data-delete="' + U.escapeHtml(expense.id) +
          '" title="Delete expense" aria-label="Delete ' + U.escapeHtml(expense.title) + '">' + U.icon("trash") + "</button>" +
      "</div></td></tr>";
  }

  function render() {
    const body = document.getElementById("expenseTableBody");
    if (!body) return;

    const categorySelect = document.getElementById("expenseCategoryFilter");
    const currentCategory = categorySelect.value;
    categorySelect.innerHTML = '<option value="">All categories</option>' +
      Store.getCategories().map(function (c) {
        return '<option value="' + U.escapeHtml(c.id) + '">' + U.escapeHtml(c.name) + "</option>";
      }).join("");
    categorySelect.value = Store.getCategory(currentCategory) ? currentCategory : "";
    filters.category = categorySelect.value;

    const rows = getFiltered();
    body.innerHTML = rows.map(rowHtml).join("");

    const all = Store.getExpenses();
    const total = U.sum(rows, function (e) { return e.amount; });
    const tableWrap = body.closest(".table-wrap");
    const empty = document.getElementById("expenseEmpty");
    if (tableWrap) tableWrap.hidden = rows.length === 0;
    if (empty) empty.hidden = rows.length > 0;

    const isFiltered = Boolean(filters.search || filters.category || filters.payment || filters.from || filters.to);
    const emptyText = document.getElementById("expenseEmptyText");
    if (emptyText) {
      emptyText.textContent = isFiltered
        ? "No expenses match your filters. Try changing the search or date range."
        : (all.length ? "No expenses yet." : "Add your first expense to start tracking your spending.");
    }
    const emptyAdd = document.getElementById("expenseEmptyAdd");
    if (emptyAdd) emptyAdd.hidden = isFiltered;

    U.setText("expenseResultCount", rows.length + " " + U.plural(rows.length, "expense") +
      (isFiltered ? " found" : ""));
    U.setText("expenseResultTotal", rows.length ? "Showing " + U.money(total) : "");
    U.setText("expenseSummary", all.length + " " + U.plural(all.length, "expense") + " recorded · " +
      U.money(U.sum(all, function (e) { return e.amount; })) + " total");
  }

  async function confirmDelete(id) {
    const expense = Store.getExpenses().find(function (e) { return e.id === id; });
    if (!expense) return;
    const confirmed = await App.UI.confirm({
      title: "Delete this expense?",
      message: '"' + expense.title + '" (' + U.money(expense.amount) + ') will be removed permanently from your account.',
      confirmLabel: "Delete expense",
      danger: true
    });
    if (!confirmed) return;
    try {
      await Store.deleteExpense(id);
      App.UI.toast("Expense deleted.", "success");
    } catch (error) {
      App.UI.toast(error && error.message ? error.message : "Could not delete the expense.", "error");
    }
  }

  function init() {
    const map = {
      expenseSearch: "search", expenseCategoryFilter: "category", expensePaymentFilter: "payment",
      expenseFrom: "from", expenseTo: "to", expenseSort: "sort"
    };
    Object.keys(map).forEach(function (id) {
      const element = document.getElementById(id);
      if (!element) return;
      const eventName = element.type === "search" ? "input" : "change";
      element.addEventListener(eventName, function () {
        filters[map[id]] = element.value;
        render();
      });
    });

    document.getElementById("expenseClearFilters")?.addEventListener("click", function () {
      Object.keys(filters).forEach(function (key) { filters[key] = key === "sort" ? "date_desc" : ""; });
      ["expenseSearch", "expenseCategoryFilter", "expensePaymentFilter", "expenseFrom", "expenseTo"].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.value = "";
      });
      document.getElementById("expenseSort").value = "date_desc";
      render();
    });

    document.getElementById("addExpenseBtn")?.addEventListener("click", function () { openForm(null); });
    document.getElementById("expenseEmptyAdd")?.addEventListener("click", function () { openForm(null); });

    const body = document.getElementById("expenseTableBody");
    if (body) {
      body.addEventListener("click", function (event) {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");
        if (editButton) {
          const found = Store.getExpenses().find(function (e) { return e.id === editButton.dataset.edit; });
          if (found) openForm(found);
        }
        if (deleteButton) confirmDelete(deleteButton.dataset.delete);
      });
    }
  }

  App.Expenses = { init: init, render: render, openForm: openForm };
})(window.App = window.App || {});
