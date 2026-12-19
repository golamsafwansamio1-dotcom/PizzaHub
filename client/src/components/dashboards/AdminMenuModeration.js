"use client";

import { useCallback, useState } from "react";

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
import { useAdminWorkspace } from "@/hooks/useDashboardData";

export default function AdminMenuModeration({
  items: providedItems,
  loading: providedLoading,
  error: providedError,
  refresh: providedRefresh,
}) {
  const useFallback =
    providedItems === undefined &&
    providedLoading === undefined &&
    providedError === undefined &&
    providedRefresh === undefined;
  const fallback = useAdminWorkspace(useFallback);

  const items = providedItems ?? fallback.pendingMenu;
  const loading = providedLoading ?? fallback.loading;
  const error = providedError ?? fallback.errors?.pendingMenu ?? "";
  const refresh = providedRefresh ?? fallback.refresh;

  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState("success");
  const [actionError, setActionError] = useState("");
  const [processingId, setProcessingId] = useState("");
  const [dialog, setDialog] = useState(null);

  const runAction = useCallback(
    async (action, item, reason = "") => {
      try {
        setProcessingId(item._id);
        setActionError("");
        setMessage("");

        const endpoint =
          action === "approve"
            ? `/api/admin/approve-menu/${item._id}`
            : `/api/admin/reject-menu/${item._id}`;

        const result = await apiFetch(endpoint, {
          method: "PATCH",
          ...(action === "reject"
            ? { body: JSON.stringify({ reason: reason.trim() }) }
            : {}),
        });

        setMessage(
          result.message ||
            (action === "approve" ? "Item approved." : "Item rejected.")
        );
        setMessageTone("success");
        setDialog(null);
        await refresh?.();
      } catch (err) {
        setActionError(err.message || "Unable to update menu item.");
        setMessageTone("error");
        setDialog(null);
      } finally {
        setProcessingId("");
      }
    },
    [refresh]
  );

  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading
        eyebrow="Moderation queue"
        title="Approve products"
        description="Review items submitted by vendors. Approved items become visible in the storefront."
        icon="shield"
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

      {message && (
        <Alert tone={messageTone} className="mb-5">
          {message}
        </Alert>
      )}
      {actionError && (
        <Alert tone="error" className="mb-5">
          {actionError}
        </Alert>
      )}

      {error && !loading ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : loading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="checkCircle"
          title="Queue is clear"
          description="All vendor submissions have been reviewed."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Card key={item._id} className="overflow-hidden">
              <div className="relative h-40 bg-slate-100">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image}
                    alt={item.itemName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-400">
                    <Icon name="pizza" size={32} />
                  </div>
                )}
                <span className="absolute left-3 top-3">
                  <StatusBadge status={item.status} />
                </span>
              </div>

              <div className="p-5">
                <h3 className="text-base font-bold text-slate-800">
                  {item.itemName}
                </h3>
                <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-slate-500">
                  {item.description}
                </p>
                <p className="mt-3 text-sm font-extrabold text-orange-500">
                  {formatCurrency(item.price)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.category} · {item.location}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDialog({
                        action: "approve",
                        item,
                        title: "Approve this item?",
                        description: `“${item.itemName}” will become visible in the public menu.`,
                      })
                    }
                    disabled={processingId === item._id}
                    className={buttonClasses("success", "sm")}
                  >
                    <Icon name="check" size={13} />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDialog({
                        action: "reject",
                        item,
                        title: "Reject this item?",
                        description: `“${item.itemName}” will be returned to the vendor. A reason is required.`,
                      })
                    }
                    disabled={processingId === item._id}
                    className={buttonClasses("danger", "sm")}
                  >
                    <Icon name="xCircle" size={13} />
                    Reject
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(dialog)}
        title={dialog?.title || "Confirm action"}
        description={dialog?.description}
        confirmLabel={dialog?.action === "reject" ? "Reject item" : "Approve item"}
        tone={dialog?.action === "reject" ? "danger" : "primary"}
        requireInput={dialog?.action === "reject"}
        inputLabel="Reason for rejection"
        inputPlaceholder="Explain what needs to be changed"
        loading={Boolean(processingId)}
        onCancel={() => setDialog(null)}
        onConfirm={(reason) => runAction(dialog.action, dialog.item, reason)}
      />
    </Card>
  );
}
