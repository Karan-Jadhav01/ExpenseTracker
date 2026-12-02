/* =============================================================
   income.js — income CRUD, search, filters and sorting
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  const Store = App.Storage;

  const filters = { search: "", from: "", to: "", sort: "date_desc" };

  function openForm(income) {
    const editing = Boolean(income);
    const data = income || { source: "", amount: "", date: U.todayISO(), description: "" };

    App.UI.openModal({
      title: editing ? "Edit income" : "Add new income",
      subtitle: editing ? "Update the details below." : "Record money coming in.",
      submitLabel: editing ? "Save changes" : "Add income",
      body:
        '<div class="form-grid">' +
          '<label class="form-field form-span-2"><span>Income source *</span>' +
            '<input type="text" name="source" maxlength="60" placeholder="e.g. Salary, Freelance" value="' +
            U.escapeHtml(data.source) + '" required />' +
            '<small class="field-error" data-error-for="source"></small></label>' +
          '<label class="form-field"><span>Amount *</span><div class="input-prefix"><span>$</span>' +
            '<input type="number" name="amount" min="0.01" step="0.01" placeholder="0.00" value="' +
            U.escapeHtml(data.amount) + '" required /></div>' +
            '<small class="field-error" data-error-for="amount"></small></label>' +
          '<label class="form-field"><span>Date *</span>' +
            '<input type="date" name="date" value="' + U.escapeHtml(data.date) + '" required />' +
            '<small class="field-error" data-error-for="date"></small></label>' +
          '<label class="form-field form-span-2"><span>Description <em>(optional)</em></span>' +
            '<textarea name="description" rows="3" maxlength="300" placeholder="Add a note about this income…">' +
            U.escapeHtml(data.description) + "</textarea></label>" +
        "</div>",
      onSubmit: async function (form) {
        const values = readAndValidate(form);
        if (!values) return false;
        try {
          if (editing) {
            await Store.updateIncome(income.id, values);
            App.UI.toast("Income updated.", "success");
          } else {
            await Store.addIncome(values);
            App.UI.toast("Income added.", "success");
          }
          return true;
        } catch (error) {
          App.UI.toast(error && error.message ? error.message : "Could not save the income record.", "error");
          return false;
        }
      }
    });
  }

  function readAndValidate(form) {
    const values = {
      source: form.elements.source.value.trim(),
      amount: form.elements.amount.value,
      date: form.elements.date.value,
      description: form.elements.description.value.trim()
    };
    const errors = {
      source: values.source ? "" : "Please enter an income source.",
      amount: "",
      date: U.isValidDate(values.date) ? "" : "Please choose a valid date."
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
    let rows = Store.getIncomes();
    const query = filters.search.trim().toLowerCase();
    if (query) {
      rows = rows.filter(function (i) {
        return i.source.toLowerCase().indexOf(query) >= 0 || i.description.toLowerCase().indexOf(query) >= 0;
      });
    }
    if (U.isValidDate(filters.from)) rows = rows.filter(function (i) { return i.date >= filters.from; });
    if (U.isValidDate(filters.to)) rows = rows.filter(function (i) { return i.date <= filters.to; });

    const sorters = {
      date_desc: function (a, b) { return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt); },
      date_asc: function (a, b) { return a.date.localeCompare(b.date); },
      amount_desc: function (a, b) { return b.amount - a.amount; },
      amount_asc: function (a, b) { return a.amount - b.amount; },
      source_asc: function (a, b) { return a.source.localeCompare(b.source); }
    };
    return rows.sort(sorters[filters.sort] || sorters.date_desc);
  }

  function rowHtml(income) {
    return "<tr>" +
      '<td data-label="Source"><div class="cell-title"><span class="income-dot">' + U.icon("trending-up") + "</span>" +
        U.escapeHtml(income.source) + "</div></td>" +
      '<td data-label="Date">' + U.escapeHtml(U.formatDate(income.date)) + "</td>" +
      '<td data-label="Description"><div class="cell-sub">' +
        (income.description ? U.escapeHtml(income.description) : "No description") + "</div></td>" +
      '<td data-label="Amount" class="ta-right"><strong class="amount-in">+' + U.money(income.amount) + "</strong></td>" +
      '<td data-label="Actions" class="ta-right"><div class="row-actions">' +
        '<button class="icon-btn icon-btn-sm" type="button" data-edit="' + U.escapeHtml(income.id) +
          '" title="Edit income" aria-label="Edit ' + U.escapeHtml(income.source) + '">' + U.icon("edit") + "</button>" +
        '<button class="icon-btn icon-btn-sm icon-btn-danger" type="button" data-delete="' + U.escapeHtml(income.id) +
          '" title="Delete income" aria-label="Delete ' + U.escapeHtml(income.source) + '">' + U.icon("trash") + "</button>" +
      "</div></td></tr>";
  }

  function render() {
    const body = document.getElementById("incomeTableBody");
    if (!body) return;

    const rows = getFiltered();
    body.innerHTML = rows.map(rowHtml).join("");

    const all = Store.getIncomes();
    const isFiltered = Boolean(filters.search || filters.from || filters.to);
    const tableWrap = body.closest(".table-wrap");
    const empty = document.getElementById("incomeEmpty");
    if (tableWrap) tableWrap.hidden = rows.length === 0;
    if (empty) empty.hidden = rows.length > 0;
    const emptyAdd = document.getElementById("incomeEmptyAdd");
    if (emptyAdd) emptyAdd.hidden = isFiltered;

    U.setText("incomeResultCount", rows.length + " " + U.plural(rows.length, "record") +
      (isFiltered ? " found" : ""));
    U.setText("incomeResultTotal", rows.length ? "Showing " + U.money(U.sum(rows, function (i) { return i.amount; })) : "");
    U.setText("incomeSummary", all.length + " " + U.plural(all.length, "record") + " · " +
      U.money(U.sum(all, function (i) { return i.amount; })) + " total");
  }

  async function confirmDelete(id) {
    const income = Store.getIncomes().find(function (i) { return i.id === id; });
    if (!income) return;
    const confirmed = await App.UI.confirm({
      title: "Delete this income?",
      message: '"' + income.source + '" (' + U.money(income.amount) + ') will be removed permanently from your account.',
      confirmLabel: "Delete income",
      danger: true
    });
    if (!confirmed) return;
    try {
      await Store.deleteIncome(id);
      App.UI.toast("Income deleted.", "success");
    } catch (error) {
      App.UI.toast(error && error.message ? error.message : "Could not delete the income record.", "error");
    }
  }

  function init() {
    const map = { incomeSearch: "search", incomeFrom: "from", incomeTo: "to", incomeSort: "sort" };
    Object.keys(map).forEach(function (id) {
      const element = document.getElementById(id);
      if (!element) return;
      element.addEventListener(element.type === "search" ? "input" : "change", function () {
        filters[map[id]] = element.value;
        render();
      });
    });

    document.getElementById("incomeClearFilters")?.addEventListener("click", function () {
      filters.search = filters.from = filters.to = "";
      filters.sort = "date_desc";
      ["incomeSearch", "incomeFrom", "incomeTo"].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.value = "";
      });
      document.getElementById("incomeSort").value = "date_desc";
      render();
    });

    document.getElementById("addIncomeBtn")?.addEventListener("click", function () { openForm(null); });
    document.getElementById("incomeEmptyAdd")?.addEventListener("click", function () { openForm(null); });

    const body = document.getElementById("incomeTableBody");
    if (body) {
      body.addEventListener("click", function (event) {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");
        if (editButton) {
          const found = Store.getIncomes().find(function (i) { return i.id === editButton.dataset.edit; });
          if (found) openForm(found);
        }
        if (deleteButton) confirmDelete(deleteButton.dataset.delete);
      });
    }
  }

  App.Income = { init: init, render: render, openForm: openForm };
})(window.App = window.App || {});
