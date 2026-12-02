/* =============================================================
   dashboard.js — every number here is calculated from stored data
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  const Store = App.Storage;

  function getStats() {
    const expenses = Store.getExpenses();
    const incomes = Store.getIncomes();
    const thisMonth = U.todayISO().slice(0, 7);
    const lastMonth = U.shiftMonth(thisMonth, -1);
    const inMonth = function (rows, key) {
      return rows.filter(function (row) { return U.monthKey(row.date) === key; });
    };
    const totalIncome = U.sum(incomes, function (i) { return i.amount; });
    const totalExpense = U.sum(expenses, function (e) { return e.amount; });

    return {
      expenses: expenses,
      incomes: incomes,
      totalIncome: totalIncome,
      totalExpense: totalExpense,
      balance: totalIncome - totalExpense,
      thisMonth: thisMonth,
      monthExpense: U.sum(inMonth(expenses, thisMonth), function (e) { return e.amount; }),
      monthIncome: U.sum(inMonth(incomes, thisMonth), function (i) { return i.amount; }),
      lastMonthExpense: U.sum(inMonth(expenses, lastMonth), function (e) { return e.amount; })
    };
  }

  function renderStats(stats) {
    U.setText("statBalance", U.money(stats.balance));
    U.setText("statIncome", U.money(stats.totalIncome));
    U.setText("statExpense", U.money(stats.totalExpense));
    U.setText("statMonthExpense", U.money(stats.monthExpense));

    U.setText("statBalanceFoot", stats.incomes.length + " " + U.plural(stats.incomes.length, "income") + " · " +
      stats.expenses.length + " " + U.plural(stats.expenses.length, "expense"));

    U.setText("statIncomeFoot", "This month: " + U.money(stats.monthIncome));

    if (stats.lastMonthExpense > 0) {
      const change = Math.round(((stats.monthExpense - stats.lastMonthExpense) / stats.lastMonthExpense) * 100);
      const direction = change >= 0 ? "up" : "down";
      U.setText("statExpenseFoot", "This month: " + U.money(stats.monthExpense));
      const monthFoot = document.getElementById("statMonthFoot");
      if (monthFoot) {
        monthFoot.textContent = Math.abs(change) + "% " + direction + " vs last month";
        monthFoot.classList.toggle("is-positive", change < 0);
        monthFoot.classList.toggle("is-negative", change >= 0);
      }
    } else {
      U.setText("statExpenseFoot", "Across " + stats.expenses.length + " " + U.plural(stats.expenses.length, "expense"));
      U.setText("statMonthFoot", stats.monthExpense > 0 ? "Current month spending" : "No expenses this month yet");
    }
  }

  function renderMonthlyChart(stats) {
    const target = document.getElementById("dashboardMonthlyChart");
    if (!target) return;
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(U.shiftMonth(stats.thisMonth, -i));
    const totals = months.map(function (key) {
      return U.sum(stats.expenses.filter(function (e) { return U.monthKey(e.date) === key; }), function (e) { return e.amount; });
    });
    target.innerHTML = App.Charts.bars(
      months.map(function (key) { return U.monthLabel(key); }),
      [{ name: "Expense", color: "#6366f1", values: totals }],
      "Monthly expenses for the last six months"
    );
  }

  function renderBreakdown(stats) {
    const donutTarget = document.getElementById("dashboardDonut");
    const listTarget = document.getElementById("dashboardBreakdown");
    if (!donutTarget || !listTarget) return;

    const monthExpenses = stats.expenses.filter(function (e) { return U.monthKey(e.date) === stats.thisMonth; });
    const grouped = {};
    monthExpenses.forEach(function (expense) {
      grouped[expense.category] = (grouped[expense.category] || 0) + expense.amount;
    });
    const segments = Object.keys(grouped).map(function (id) {
      return { label: Store.categoryName(id), value: grouped[id], color: Store.categoryColor(id) };
    }).sort(function (a, b) { return b.value - a.value; });

    const chart = App.Charts.donut(segments);
    donutTarget.innerHTML = chart.svg;
    listTarget.innerHTML = chart.legend || '<p class="muted-empty">Add expenses this month to see your breakdown.</p>';
    U.setText("breakdownTotal", U.money(stats.monthExpense));
    U.setText("breakdownPeriod", U.monthLabel(stats.thisMonth, false) + " · " + monthExpenses.length + " " +
      U.plural(monthExpenses.length, "expense"));
  }

  function renderRecent() {
    const target = document.getElementById("recentList");
    if (!target) return;
    const recent = Store.getAllTransactions().slice(0, 6);

    if (!recent.length) {
      target.innerHTML = '<div class="empty-state empty-state-inline"><span class="empty-icon">' + U.icon("wallet") +
        '</span><h3>Nothing here yet</h3><p>Add an income or expense and it will show up here.</p></div>';
      return;
    }

    target.innerHTML = recent.map(function (item) {
      const income = item.type === "income";
      const iconName = income ? "trending-up" : "receipt";
      const detail = income ? "Income" : Store.categoryName(item.category);
      return '<div class="recent-row">' +
        '<span class="recent-icon ' + (income ? "is-income" : "is-expense") + '">' + U.icon(iconName) + "</span>" +
        '<div class="recent-info"><strong>' + U.escapeHtml(item.title) + "</strong>" +
          "<span>" + U.escapeHtml(detail) + " · " + U.escapeHtml(U.relativeDate(item.date)) + "</span></div>" +
        '<strong class="' + (income ? "amount-in" : "amount-out") + '">' +
          (income ? "+" : "−") + U.money(item.amount) + "</strong></div>";
    }).join("");
  }

  function render() {
    const stats = getStats();
    renderStats(stats);
    renderMonthlyChart(stats);
    renderBreakdown(stats);
    renderRecent();
  }

  App.Dashboard = { render: render, getStats: getStats };
})(window.App = window.App || {});
