/* =============================================================
   reports.js — date-range reports and analytics
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  const Store = App.Storage;

  const state = { preset: "thisMonth", from: "", to: "" };

  function currentRange() {
    if (state.preset === "custom") {
      return {
        from: state.from,
        to: state.to,
        label: "Custom range",
        valid: U.isValidDate(state.from) && U.isValidDate(state.to) && state.from <= state.to
      };
    }
    const range = U.rangeForPreset(state.preset) || U.rangeForPreset("thisMonth");
    return { from: range.from, to: range.to, label: range.label, valid: true };
  }

  function monthKeysForRange(range) {
    let key = U.monthKey(range.from);
    const end = U.monthKey(range.to);
    const keys = [];
    let guard = 0;
    while (key && key <= end && guard < 240) {
      keys.push(key);
      key = U.shiftMonth(key, 1);
      guard++;
    }
    return keys.length > 12 ? keys.slice(-12) : keys;
  }

  function expensesIn(transactions) {
    return transactions.filter(function (t) { return t.type === "expense"; });
  }

  function incomesIn(transactions) {
    return transactions.filter(function (t) { return t.type === "income"; });
  }

  function groupByMonth(rows) {
    const groups = {};
    rows.forEach(function (row) {
      const key = U.monthKey(row.date);
      groups[key] = (groups[key] || 0) + row.amount;
    });
    return groups;
  }

  function groupByCategory(expenses) {
    const groups = {};
    expenses.forEach(function (expense) {
      const id = expense.category || "others";
      groups[id] = (groups[id] || 0) + expense.amount;
    });
    return Object.keys(groups).map(function (id) {
      return { id: id, label: Store.categoryName(id), value: groups[id], color: Store.categoryColor(id) };
    }).sort(function (a, b) { return b.value - a.value; });
  }

  function last8Weeks() {
    const today = U.parseDate(U.todayISO());
    const weekday = (today.getDay() + 6) % 7; // Monday = 0
    const thisMonday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - weekday);
    const expenses = Store.getExpenses();
    const weeks = [];

    for (let i = 7; i >= 0; i--) {
      const start = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - i * 7);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      const from = U.toISO(start);
      const to = U.toISO(end);
      const total = U.sum(expenses.filter(function (e) { return e.date >= from && e.date <= to; }), function (e) { return e.amount; });
      weeks.push({
        label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(start),
        from: from,
        to: to,
        total: total
      });
    }
    return weeks;
  }

  function renderKpis(expenses, incomes, categories) {
    const income = U.sum(incomes, function (i) { return i.amount; });
    const expense = U.sum(expenses, function (e) { return e.amount; });
    const savings = income - expense;
    const rate = income > 0 ? Math.round((savings / income) * 100) : 0;

    U.setText("reportIncome", U.money(income));
    U.setText("reportExpense", U.money(expense));
    U.setText("reportSavings", U.money(savings));
    U.setText("reportRate", income > 0 ? rate + "%" : "—");
    U.setText("reportIncomeFoot", incomes.length + " " + U.plural(incomes.length, "record") + " in period");
    U.setText("reportExpenseFoot", expenses.length + " " + U.plural(expenses.length, "expense") + " in period");
    U.setText("reportSavingsFoot", savings < 0 ? "Spending exceeded income" : "Income minus expenses");
    U.setText("reportRateFoot", income > 0 ? "Of income kept" : "No income in this period");

    if (categories.length) {
      U.setText("reportTopCategory", categories[0].label);
      U.setText("reportTopCategoryFoot", U.money(categories[0].value) + " · " +
        Math.round((categories[0].value / expense) * 100) + "% of expenses");
    } else {
      U.setText("reportTopCategory", "—");
      U.setText("reportTopCategoryFoot", "No expenses in this period");
    }
  }

  function renderCharts(range, expenses, incomes, categories) {
    const keys = monthKeysForRange(range);
    const incomeByMonth = groupByMonth(incomes);
    const expenseByMonth = groupByMonth(expenses);

    const monthlyTarget = document.getElementById("reportMonthlyChart");
    if (monthlyTarget) {
      monthlyTarget.innerHTML = App.Charts.bars(keys.map(function (k) { return U.monthLabel(k); }), [
        { name: "Income", color: "#22c55e", values: keys.map(function (k) { return incomeByMonth[k] || 0; }) },
        { name: "Expense", color: "#f43f5e", values: keys.map(function (k) { return expenseByMonth[k] || 0; }) }
      ], "Income versus expenses by month");
    }

    const categoryTarget = document.getElementById("reportCategoryBars");
    if (categoryTarget) categoryTarget.innerHTML = App.Charts.horizontalBars(categories);

    const weeks = last8Weeks();
    const weeklyTarget = document.getElementById("reportWeeklyChart");
    if (weeklyTarget) {
      weeklyTarget.innerHTML = App.Charts.lines(
        weeks.map(function (w) { return w.label; }),
        [{ name: "Spent", color: "#6366f1", values: weeks.map(function (w) { return w.total; }) }],
        "Weekly spending over the last eight weeks"
      );
    }

    const trendKeys = [];
    const currentMonth = U.todayISO().slice(0, 7);
    for (let i = 11; i >= 0; i--) trendKeys.push(U.shiftMonth(currentMonth, -i));
    const allExpenses = Store.getExpenses();
    const allIncomes = Store.getIncomes();
    const allExpenseByMonth = groupByMonth(allExpenses);
    const allIncomeByMonth = groupByMonth(allIncomes);
    const trendTarget = document.getElementById("reportMonthlyTrend");
    if (trendTarget) {
      trendTarget.innerHTML = App.Charts.lines(trendKeys.map(function (k) { return U.monthLabel(k); }), [
        { name: "Income", color: "#22c55e", values: trendKeys.map(function (k) { return allIncomeByMonth[k] || 0; }) },
        { name: "Expense", color: "#f43f5e", values: trendKeys.map(function (k) { return allExpenseByMonth[k] || 0; }) }
      ], "Monthly income and expense trend");
    }
  }

  function render() {
    const range = currentRange();
    U.setText("reportRangeLabel", range.label + " · " +
      (U.isValidDate(range.from) ? U.formatDate(range.from) : "—") + " – " +
      (U.isValidDate(range.to) ? U.formatDate(range.to) : "—"));

    const fromInput = document.getElementById("reportFrom");
    const toInput = document.getElementById("reportTo");
    if (fromInput && document.activeElement !== fromInput) fromInput.value = range.from;
    if (toInput && document.activeElement !== toInput) toInput.value = range.to;

    if (!range.valid) {
      U.setText("reportRangeLabel", "Invalid range · start date must be before the end date");
      return;
    }

    const transactions = Store.getAllTransactions().filter(function (t) {
      return t.date >= range.from && t.date <= range.to;
    });
    const expenses = expensesIn(transactions);
    const incomes = incomesIn(transactions);
    const categories = groupByCategory(expenses);

    renderKpis(expenses, incomes, categories);
    renderCharts(range, expenses, incomes, categories);
  }

  function setPreset(preset) {
    state.preset = preset;
    const range = currentRange();
    state.from = range.from;
    state.to = range.to;
    document.querySelectorAll("#reportPresets [data-preset]").forEach(function (button) {
      button.classList.toggle("is-active", button.dataset.preset === preset);
    });
    render();
  }

  function init() {
    const presets = document.getElementById("reportPresets");
    if (presets) {
      presets.addEventListener("click", function (event) {
        const button = event.target.closest("[data-preset]");
        if (button) setPreset(button.dataset.preset);
      });
    }

    document.getElementById("reportApply")?.addEventListener("click", function () {
      state.from = document.getElementById("reportFrom").value;
      state.to = document.getElementById("reportTo").value;
      if (!U.isValidDate(state.from) || !U.isValidDate(state.to)) {
        App.UI.toast("Please choose valid start and end dates.", "error");
        return;
      }
      if (state.from > state.to) {
        App.UI.toast("The start date must be before the end date.", "error");
        return;
      }
      state.preset = "custom";
      document.querySelectorAll("#reportPresets [data-preset]").forEach(function (button) {
        button.classList.remove("is-active");
      });
      render();
      App.UI.toast("Report range applied.", "success");
    });

    const initial = U.rangeForPreset("thisMonth");
    state.from = initial.from;
    state.to = initial.to;
  }

  App.Reports = { init: init, render: render };
})(window.App = window.App || {});
