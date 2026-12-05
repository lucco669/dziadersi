"use server";

import { revalidatePath, refresh } from "next/cache";
import { redirect } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { localizePath } from "@/i18n/routes";
import { requireAdmin } from "@/lib/admin/access";
import { findOperationAccounts } from "@/lib/admin/operations";
import {
  courtId, courtState, operationFeature, operationFilters, operationNotice, operationRevision, operationsHref, operationUuid,
  type OperationFilters, type OperationNotice,
} from "@/lib/admin/operations-model";
import { normalizeEmail } from "@/lib/newsletter";

type Mutation = "court" | "feature" | "account";

function back(locale: Locale, filters: OperationFilters, notice: OperationNotice): never {
  redirect(localizePath(operationsHref(filters, notice, "#operation-result"), locale));
}

function finish(locale: Locale, filters: OperationFilters, result: { data: unknown; error: unknown }): never {
  refresh();
  back(locale, filters, (result.error ? undefined : operationNotice(result.data)) ?? "failed");
}

export async function mutateOperation(locale: Locale, current: OperationFilters, kind: Mutation, form: FormData) {
  if (!hasLocale(locale)) return;
  const { user, admin } = await requireAdmin(locale);
  const filters = operationFilters(current);
  const revision = operationRevision(form.get("revision"));
  const value = form.get("value");
  if (revision === undefined) back(locale, filters, "invalid");

  if (kind === "court") {
    const id = courtId(form.get("id"));
    const status = courtState(value);
    if (!id || !status) back(locale, filters, "invalid");
    const result = await admin.rpc("admin_review_court_case", { p_actor: user.id, p_id: id, p_revision: revision, p_status: status });
    if (!result.error && result.data === "saved") revalidatePath("/[lang]/profil", "page");
    finish(locale, filters, result);
  }

  if (value !== "true" && value !== "false") back(locale, filters, "invalid");
  if (kind === "feature") {
    const key = operationFeature(form.get("id"));
    if (!key) back(locale, filters, "invalid");
    const result = await admin.rpc("admin_set_operation_feature", { p_actor: user.id, p_key: key, p_revision: revision, p_enabled: value === "true" });
    finish(locale, filters, result);
  }

  if (kind !== "account" || !filters.account || form.get("confirm") !== "yes") back(locale, filters, "invalid");
  const result = await admin.rpc("admin_set_contribution_control", {
    p_actor: user.id, p_account: filters.account, p_revision: revision, p_restricted: value === "true",
  });
  finish(locale, filters, result);
}

export async function searchOperationAccount(locale: Locale, current: OperationFilters, form: FormData) {
  if (!hasLocale(locale)) return;
  const { admin } = await requireAdmin(locale);
  const filters = operationFilters({ status: current?.status, before: current?.before });
  const query = form.get("query");
  const id = operationUuid(typeof query === "string" ? query.trim() : query);
  const email = id ? null : normalizeEmail(query);
  if (!id && !email) back(locale, filters, "invalid");
  const accounts = await findOperationAccounts(admin, id ?? null, email);
  if (!accounts) back(locale, filters, "failed");
  if (accounts.length !== 1) back(locale, filters, accounts.length ? "ambiguous" : "missing");
  redirect(localizePath(operationsHref({ ...filters, account: accounts[0].id }, undefined, "#konta"), locale));
}
