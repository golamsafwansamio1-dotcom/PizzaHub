"use client";

import { useCallback, useEffect, useState } from "react";

import Icon from "@/components/Icons";
import {
  Alert,
  buttonClasses,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  formatCurrency,
  SectionHeading,
  Skeleton,
  StatusBadge,
} from "@/components/ui/DashboardUI";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useVendorWorkspace } from "@/hooks/useDashboardData";

const emptyForm = {
  itemName: "",
  description: "",
  price: "",
  category: "Pizza",
  image: "",
  location: "",
};

const CATEGORIES = ["Pizza", "Burger", "Pasta", "Drinks", "Dessert"];

export function PremiumCard({ premium, loading = false, onUpgraded }) {
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [error, setError] = useState("");

  // Only the MongoDB-backed status is authoritative. A stale Better Auth
  // session value must never show Premium that Stripe has not confirmed.
  const hasStatus = Boolean(premium && typeof premium === "object");
  const isPremium = hasStatus && premium.isPremium === true;
  const statusText = loading
    ? "Checking..."
    : !hasStatus
      ? "Unavailable"
      : premium.subscriptionStatus || (isPremium ? "active" : "Not subscribed");

  const handleUpgrade = async () => {
    try {
      setCheckoutLoading(true);
      setError("");

      const result = await apiFetch("/api/stripe/create-checkout-session", {
        method: "POST",
      });

      if (!result?.url) {
        throw new Error("Unable to start Premium checkout.");
      }

      window.location.href = result.url;
    } catch (err) {
      setError(err.message || "Unable to start Premium checkout.");
      setCheckoutLoading(false);
    }
  };

  return (
    <section id="premium" className="scroll-mt-28">
      <Card className="overflow-hidden">
        <div className="relative overflow-hidden bg-gradient-to-br from-orange-500 via-orange-500 to-amber-500 px-6 py-7 text-white sm:px-8">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-xl"
          />
          <div className="relative flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-orange-100">
                <Icon name="crown" size={15} />
                Vendor premium
              </div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {isPremium ? "Premium is active" : "Grow without limits"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-orange-50">
                Premium vendors can keep unlimited active menu items. Free
                accounts are limited to three active items.
              </p>
            </div>

            {isPremium ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-white/20 px-5 py-2.5 text-sm font-bold ring-1 ring-white/30 backdrop-blur">
                <Icon name="checkCircle" size={16} />
                Premium active
              </span>
            ) : (
              <button
                type="button"
                onClick={handleUpgrade}
                disabled={checkoutLoading || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-orange-600 shadow-lg transition hover:bg-orange-50 disabled:opacity-60"
              >
                <Icon name="crown" size={16} />
                {checkoutLoading ? "Connecting to Stripe..." : "Upgrade for $4.99/mo"}
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-100 p-5 sm:grid-cols-3 sm:p-6">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Current plan
            </p>
            <p className="mt-2 text-sm font-bold text-slate-800">
              {!premium && !loading
                ? "Status unavailable"
                : isPremium
                  ? "Premium"
                  : loading
                    ? "Checking..."
                    : "Free"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active items
            </p>
            <p className="mt-2 text-sm font-bold text-slate-800">
              {isPremium ? "Unlimited" : "Up to 3"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Stripe status
            </p>
            <p className="mt-2 text-sm font-bold capitalize text-slate-800">
              {statusText}
            </p>
          </div>
        </div>

        {(error || onUpgraded) && (
          <div className="border-t border-slate-100 px-5 py-4 sm:px-6">
            {error && <Alert tone="error">{error}</Alert>}
            {premium?.isPremium && onUpgraded ? (
              <Alert tone="success" title="Subscription verified">
                Your MongoDB subscription record is active.
              </Alert>
            ) : null}
          </div>
        )}
      </Card>
    </section>
  );
}

function formStateFromItem(item) {
  if (!item) {
    return { formData: emptyForm, imagePreview: "" };
  }

  return {
    formData: {
      itemName: item.itemName || "",
      description: item.description || "",
      price: String(item.price ?? ""),
      category: item.category || "Pizza",
      image: item.image || "",
      location: item.location || "",
    },
    imagePreview: item.image || "",
  };
}

export function VendorPizzaForm({ editingItem, loading = false, onSaved, onCancelEdit, notice }) {
  const { data: session } = useSession();
  const initial = formStateFromItem(editingItem);
  const [formData, setFormData] = useState(initial.formData);
  const [imagePreview, setImagePreview] = useState(initial.imagePreview);
  const [imageUploading, setImageUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setError("");

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be under 5 MB.");
      event.target.value = "";
      return;
    }

    try {
      setImageUploading(true);

      const upload = new FormData();
      upload.append("image", file);

      const result = await apiFetch("/api/upload/image", {
        method: "POST",
        body: upload,
      });

      if (!result.imageUrl) {
        throw new Error("Image URL was not returned by the upload service.");
      }

      setFormData((previous) => ({ ...previous, image: result.imageUrl }));
      setImagePreview(result.imageUrl);
      onSaved?.({ tone: "success", text: "Image uploaded successfully." });
    } catch (err) {
      setError(err.message || "Image upload failed.");
    } finally {
      setImageUploading(false);
      event.target.value = "";
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!formData.image) {
      setError("Please upload an image first.");
      return;
    }

    try {
      setSubmitting(true);

      const editing = Boolean(editingItem?._id);
      const result = await apiFetch(
        editing ? `/api/vendor/menu/${editingItem._id}` : "/api/vendor/menu",
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({ ...formData, price: Number(formData.price) }),
        }
      );

      setFormData(emptyForm);
      setImagePreview("");
      onSaved?.({
        tone: "success",
        text: result.message || (editing ? "Menu item updated." : "Pizza added."),
      });
      onCancelEdit?.();
    } catch (err) {
      setError(err.message || "Unable to save menu item.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!session?.user) {
    return null;
  }

  return (
    <section id="add" className="scroll-mt-28">
      <Card className="p-5 sm:p-7">
        <SectionHeading
          eyebrow="Menu builder"
          title={editingItem ? "Edit menu item" : "Add new pizza"}
          description="New and edited items are sent to admin approval before they appear in the storefront."
          icon={editingItem ? "edit" : "plus"}
        />

        {error && (
          <Alert tone="error" className="mb-5">
            {error}
          </Alert>
        )}

        {notice?.tone === "success" && (
          <Alert tone="success" className="mb-5">
            {notice.text}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-700">
            Item name
            <input
              type="text"
              name="itemName"
              value={formData.itemName}
              onChange={handleChange}
              placeholder="e.g. Pepperoni Feast"
              required
              className="field mt-2"
            />
          </label>

          <label className="block text-sm font-semibold text-slate-700">
            Price
            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleChange}
              placeholder="0.00"
              min="1"
              step="any"
              required
              className="field mt-2"
            />
          </label>

          <label className="block text-sm font-semibold text-slate-700">
            Category
            <select
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="field mt-2"
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-semibold text-slate-700">
            Restaurant location
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g. Downtown"
              required
              className="field mt-2"
            />
          </label>

          <label className="block text-sm font-semibold text-slate-700 md:col-span-2">
            Description
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Tell customers what makes this pizza special"
              rows={3}
              required
              className="field mt-2 resize-y"
            />
          </label>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700">
              Pizza image
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={imageUploading}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-orange-500 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-orange-600 disabled:opacity-60"
              />
            </label>
            <p className="mt-2 text-xs text-slate-500">
              Images are uploaded through the existing PizzaHub upload API. Max 5 MB.
            </p>

            {imageUploading && (
              <p className="mt-2 text-xs font-semibold text-orange-600">
                Uploading image...
              </p>
            )}

            {imagePreview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imagePreview}
                alt="Pizza preview"
                className="mt-3 h-40 w-full max-w-sm rounded-xl object-cover ring-1 ring-slate-200"
              />
            )}
          </div>

          <div className="flex flex-wrap gap-3 md:col-span-2">
            <button
              type="submit"
              disabled={submitting || imageUploading || loading}
              className={buttonClasses("primary", "md")}
            >
              <Icon name={editingItem ? "check" : "plus"} size={15} />
              {submitting
                ? "Saving..."
                : editingItem
                  ? "Update menu item"
                  : "Add pizza"}
            </button>

            {editingItem && (
              <button
                type="button"
                onClick={onCancelEdit}
                className={buttonClasses("secondary", "md")}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </Card>
    </section>
  );
}

export function VendorMenuList({ items, loading = false, error = "", onEdit, refresh, notice }) {
  const [actionLoading, setActionLoading] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionError, setActionError] = useState("");

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      setActionLoading(deleteTarget._id);
      setActionError("");

      const result = await apiFetch(`/api/vendor/menu/${deleteTarget._id}`, {
        method: "DELETE",
      });

      setDeleteTarget(null);
      onEdit?.(null, false);
      notice?.({ tone: "success", text: result.message || "Menu item deleted." });
      await refresh?.();
    } catch (err) {
      setActionError(err.message || "Unable to delete menu item.");
      setDeleteTarget(null);
    } finally {
      setActionLoading("");
    }
  };

  const handleAvailability = async (item) => {
    try {
      setActionLoading(item._id);
      setActionError("");

      const result = await apiFetch(
        `/api/vendor/menu/${item._id}/availability`,
        {
          method: "PATCH",
          body: JSON.stringify({ isAvailable: !item.isAvailable }),
        }
      );

      notice?.({
        tone: "success",
        text: result.message || "Availability updated.",
      });
      await refresh?.();
    } catch (err) {
      setActionError(err.message || "Unable to update availability.");
    } finally {
      setActionLoading("");
    }
  };

  return (
    <section id="menu" className="scroll-mt-28 space-y-5">
      <SectionHeading
        eyebrow="Your catalog"
        title="Manage menu"
        description="Edit items, toggle availability and remove anything you no longer offer."
        icon="edit"
        action={
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className={buttonClasses("secondary", "sm")}
          >
            <Icon name="refresh" size={14} />
            Refresh
          </button>
        }
      />

      {notice?.tone === "success" && (
        <Alert tone="success">{notice.text}</Alert>
      )}
      {actionError && <Alert tone="error">{actionError}</Alert>}
      {error && !loading && <ErrorState message={error} onRetry={refresh} />}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-80 w-full rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="pizza"
          title="Your menu is empty"
          description="Add your first pizza above. It will appear here while it waits for admin approval."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Card key={item._id} className="group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="relative h-44 overflow-hidden bg-slate-100">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image}
                    alt={item.itemName}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-400">
                    <Icon name="pizza" size={36} />
                  </div>
                )}
                <span className="absolute left-3 top-3">
                  <StatusBadge status={item.status} />
                </span>
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-bold text-slate-800">
                    {item.itemName}
                  </h3>
                  <span className="shrink-0 text-sm font-extrabold text-orange-500">
                    {formatCurrency(item.price)}
                  </span>
                </div>

                <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-slate-500">
                  {item.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1">
                    {item.category}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1">
                    {item.location}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs font-semibold text-slate-500">Available</span>
                  <StatusBadge
                    status={item.isAvailable ? "active" : "unpaid"}
                    label={item.isAvailable ? "Available" : "Unavailable"}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit?.(item, true)}
                    className={buttonClasses("secondary", "sm")}
                  >
                    <Icon name="edit" size={13} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className={buttonClasses("danger", "sm")}
                  >
                    <Icon name="trash" size={13} />
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAvailability(item)}
                    disabled={actionLoading === item._id}
                    className={`${buttonClasses("ghost", "sm")} col-span-2 ring-1 ring-slate-200`}
                  >
                    <Icon name={item.isAvailable ? "xCircle" : "checkCircle"} size={13} />
                    {actionLoading === item._id
                      ? "Updating..."
                      : item.isAvailable
                        ? "Turn off availability"
                        : "Turn on availability"}
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete menu item?"
        description={`“${deleteTarget?.itemName || "This item"}” will be permanently removed from your menu.`}
        confirmLabel="Delete item"
        loading={Boolean(actionLoading)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </section>
  );
}

export default function VendorMenuManager() {
  const { items, loading, premium, errors, refresh } = useVendorWorkspace();
  const [editingItem, setEditingItem] = useState(null);
  const [notice, setNotice] = useState(null);

  const handleEdit = useCallback((item, shouldScroll) => {
    setEditingItem(item);

    if (shouldScroll) {
      window.requestAnimationFrame(() => {
        document.getElementById("add")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }
  }, []);

  const handleNotice = useCallback((next) => {
    setNotice(next);
  }, []);

  return (
    <div className="space-y-10">
      <PremiumCard premium={premium} loading={loading} onUpgraded={refresh} />
      <VendorPizzaForm
        editingItem={editingItem}
        loading={loading}
        onSaved={handleNotice}
        onCancelEdit={() => setEditingItem(null)}
        notice={notice}
      />
      <VendorMenuList
        items={items}
        loading={loading}
        error={errors.menu}
        onEdit={handleEdit}
        refresh={refresh}
        notice={notice}
      />
    </div>
  );
}
