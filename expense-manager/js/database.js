/* =============================================================
   database.js — ALL Supabase table operations.

   This is the only module that builds database queries. It maps
   PostgreSQL snake_case rows to the camelCase records the rest of
   the application already understands.
   ============================================================= */
(function (App) {
  "use strict";

  function client() {
    const supabase = App.SupabaseClient.getClient();
    if (!supabase) throw new Error("Supabase is not configured. Add your project details in js/config.js.");
    return supabase;
  }

  function check(result, fallbackMessage) {
    if (result.error) throw new Error(result.error.message || fallbackMessage || "Database request failed.");
    return result.data;
  }

  /* ---------- row <-> app record mapping ---------- */
  function mapExpense(row) {
    return {
      id: row.id,
      title: row.title,
      amount: Number(row.amount) || 0,
      category: row.category || "",
      date: row.expense_date,
      paymentMethod: row.payment_method || "Other",
      description: row.description || "",
      createdAt: row.created_at,
      updatedAt: row.updated_at || null
    };
  }

  function expenseRow(userId, values) {
    return {
      user_id: userId,
      title: values.title,
      amount: Number(values.amount),
      category: values.category,
      expense_date: values.date,
      payment_method: values.paymentMethod || "Other",
      description: values.description || "",
      updated_at: new Date().toISOString()
    };
  }

  function mapIncome(row) {
    return {
      id: row.id,
      source: row.source,
      amount: Number(row.amount) || 0,
      date: row.income_date,
      description: row.description || "",
      createdAt: row.created_at,
      updatedAt: row.updated_at || null
    };
  }

  function incomeRow(userId, values) {
    return {
      user_id: userId,
      source: values.source,
      amount: Number(values.amount),
      income_date: values.date,
      description: values.description || "",
      updated_at: new Date().toISOString()
    };
  }

  function mapCategory(row) {
    return {
      id: row.id,
      name: row.name,
      color: row.color || "#64748b",
      type: row.type || "Expense",
      createdAt: row.created_at
    };
  }

  function mapProfile(row) {
    if (!row) return null;
    return {
      id: row.id,
      fullName: row.full_name || "",
      email: row.email || "",
      phoneNumber: row.phone_number || "",
      dateOfBirth: row.date_of_birth || "",
      gender: row.gender || "",
      avatarUrl: row.avatar_url || "",
      createdAt: row.created_at,
      updatedAt: row.updated_at || null
    };
  }

  /* ---------------- expenses ---------------- */
  async function fetchExpenses(userId) {
    const data = check(await client().from("expenses").select("*")
      .eq("user_id", userId)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }), "Could not load expenses.");
    return (data || []).map(mapExpense);
  }

  async function insertExpense(userId, values) {
    const data = check(await client().from("expenses").insert(expenseRow(userId, values)).select().single(),
      "Could not add the expense.");
    return mapExpense(data);
  }

  async function updateExpense(userId, id, values) {
    const data = check(await client().from("expenses").update(expenseRow(userId, values))
      .eq("id", id).eq("user_id", userId).select().single(), "Could not update the expense.");
    return mapExpense(data);
  }

  async function deleteExpense(userId, id) {
    check(await client().from("expenses").delete().eq("id", id).eq("user_id", userId),
      "Could not delete the expense.");
    return true;
  }

  async function deleteAllExpenses(userId) {
    check(await client().from("expenses").delete().eq("user_id", userId), "Could not clear expenses.");
  }

  /* ---------------- incomes ---------------- */
  async function fetchIncomes(userId) {
    const data = check(await client().from("incomes").select("*")
      .eq("user_id", userId)
      .order("income_date", { ascending: false })
      .order("created_at", { ascending: false }), "Could not load income.");
    return (data || []).map(mapIncome);
  }

  async function insertIncome(userId, values) {
    const data = check(await client().from("incomes").insert(incomeRow(userId, values)).select().single(),
      "Could not add the income record.");
    return mapIncome(data);
  }

  async function updateIncome(userId, id, values) {
    const data = check(await client().from("incomes").update(incomeRow(userId, values))
      .eq("id", id).eq("user_id", userId).select().single(), "Could not update the income record.");
    return mapIncome(data);
  }

  async function deleteIncome(userId, id) {
    check(await client().from("incomes").delete().eq("id", id).eq("user_id", userId),
      "Could not delete the income record.");
    return true;
  }

  async function deleteAllIncomes(userId) {
    check(await client().from("incomes").delete().eq("user_id", userId), "Could not clear income records.");
  }

  /* ---------------- categories ---------------- */
  async function fetchCategories(userId) {
    const data = check(await client().from("categories").select("*")
      .eq("user_id", userId).order("name", { ascending: true }), "Could not load categories.");
    return (data || []).map(mapCategory);
  }

  async function seedCategories(userId, defaults) {
    const rows = defaults.map(function (category) {
      return { user_id: userId, name: category.name, type: category.type || "Expense", color: category.color };
    });
    check(await client().from("categories").upsert(rows, {
      onConflict: "user_id,name,type",
      ignoreDuplicates: true
    }), "Could not create default categories.");
  }

  async function insertCategory(userId, values) {
    const data = check(await client().from("categories").insert({
      user_id: userId,
      name: values.name,
      type: values.type || "Expense",
      color: values.color || "#64748b"
    }).select().single(), "Could not add the category.");
    return mapCategory(data);
  }

  async function updateCategory(userId, id, values) {
    const payload = {};
    if (values.name !== undefined) payload.name = values.name;
    if (values.color !== undefined) payload.color = values.color;
    if (values.type !== undefined) payload.type = values.type;
    const data = check(await client().from("categories").update(payload)
      .eq("id", id).eq("user_id", userId).select().single(), "Could not update the category.");
    return mapCategory(data);
  }

  /* Expenses keep the category UUID in a text column, so no FK changes are needed. */
  async function reassignCategory(userId, fromId, toId) {
    check(await client().from("expenses").update({ category: toId, updated_at: new Date().toISOString() })
      .eq("user_id", userId).eq("category", fromId), "Could not move expenses to Others.");
  }

  async function deleteCategory(userId, id) {
    check(await client().from("categories").delete().eq("id", id).eq("user_id", userId),
      "Could not delete the category.");
    return true;
  }

  async function deleteAllCategories(userId) {
    check(await client().from("categories").delete().eq("user_id", userId), "Could not clear categories.");
  }

  /* ---------------- profile ---------------- */
  const AVATAR_BUCKET = "avatars";
  const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
  const AVATAR_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif"
  };

  async function fetchProfile(userId) {
    const data = check(await client().from("profiles").select("*").eq("id", userId).maybeSingle(),
      "Could not load your profile.");
    return mapProfile(data);
  }

  /* A missing profile is created only for the signed-in user's UUID. */
  async function upsertProfile(userId, fullName, email) {
    const data = check(await client().from("profiles").upsert({
      id: userId,
      full_name: fullName,
      email: email
    }, { onConflict: "id" }).select().single(), "Could not save your profile.");
    return mapProfile(data);
  }

  /* Only whitelisted fields are written, and only for the authenticated id. */
  async function updateProfile(userId, values) {
    const payload = {};
    if (values.fullName !== undefined) payload.full_name = String(values.fullName).trim();
    if (values.phoneNumber !== undefined) payload.phone_number = String(values.phoneNumber).trim();
    if (values.dateOfBirth !== undefined) payload.date_of_birth = values.dateOfBirth || null;
    if (values.gender !== undefined) payload.gender = values.gender || null;
    if (values.avatarUrl !== undefined) payload.avatar_url = values.avatarUrl || null;
    if (!Object.keys(payload).length) return fetchProfile(userId);

    const data = check(await client().from("profiles").update(payload)
      .eq("id", userId).select().single(), "Could not save your profile.");
    return mapProfile(data);
  }

  function avatarPathFromUrl(value) {
    const text = String(value || "").trim();
    if (!text) return "";
    const marker = "/avatars/";
    let path = text;
    if (text.indexOf(marker) >= 0) path = text.slice(text.indexOf(marker) + marker.length);
    path = path.split("?")[0].split("#")[0].replace(/^\/+/, "");
    try { path = decodeURIComponent(path); } catch (error) { /* keep raw path */ }
    return path;
  }

  async function removeAvatar(userId, path) {
    const cleanPath = String(path || "").replace(/^\/+/, "");
    if (!cleanPath || cleanPath.split("/")[0] !== userId) return false;
    check(await client().storage.from(AVATAR_BUCKET).remove([cleanPath]),
      "Could not remove the previous profile picture.");
    return true;
  }

  /* Uploads are scoped to <auth user id>/<filename> and validated again here. */
  async function uploadAvatar(userId, file, previousUrl) {
    if (!file) throw new Error("Choose an image to upload.");
    const extension = AVATAR_TYPES[file.type];
    if (!extension) throw new Error("Choose a JPG, PNG, WebP or GIF image.");
    if (file.size > AVATAR_MAX_BYTES) throw new Error("Profile pictures must be 2 MB or smaller.");

    const filename = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + extension;
    const path = userId + "/" + filename;
    const result = await client().storage.from(AVATAR_BUCKET).upload(path, file, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false
    });
    if (result.error) throw new Error(result.error.message || "Could not upload the profile picture.");

    const publicUrlResult = client().storage.from(AVATAR_BUCKET).getPublicUrl(path);
    const url = publicUrlResult && publicUrlResult.data && publicUrlResult.data.publicUrl
      ? publicUrlResult.data.publicUrl : "";

    let updatedProfile;
    try {
      updatedProfile = await updateProfile(userId, { avatarUrl: url });
    } catch (error) {
      /* Avoid leaving an orphaned file when the database write fails. */
      try { await removeAvatar(userId, path); } catch (cleanupError) { /* non-blocking */ }
      throw error;
    }

    if (previousUrl && previousUrl !== url) {
      const oldPath = avatarPathFromUrl(previousUrl);
      if (oldPath && oldPath !== path) {
        try {
          await removeAvatar(userId, oldPath);
        } catch (error) {
          console.warn("Finora: old avatar could not be removed", error);
        }
      }
    }

    return { path: path, url: url, profile: updatedProfile };
  }

  App.Database = {
    fetchExpenses: fetchExpenses,
    insertExpense: insertExpense,
    updateExpense: updateExpense,
    deleteExpense: deleteExpense,
    deleteAllExpenses: deleteAllExpenses,
    fetchIncomes: fetchIncomes,
    insertIncome: insertIncome,
    updateIncome: updateIncome,
    deleteIncome: deleteIncome,
    deleteAllIncomes: deleteAllIncomes,
    fetchCategories: fetchCategories,
    seedCategories: seedCategories,
    insertCategory: insertCategory,
    updateCategory: updateCategory,
    reassignCategory: reassignCategory,
    deleteCategory: deleteCategory,
    deleteAllCategories: deleteAllCategories,
    fetchProfile: fetchProfile,
    upsertProfile: upsertProfile,
    updateProfile: updateProfile,
    uploadAvatar: uploadAvatar,
    removeAvatar: removeAvatar,
    avatarPathFromUrl: avatarPathFromUrl
  };
})(window.App = window.App || {});
