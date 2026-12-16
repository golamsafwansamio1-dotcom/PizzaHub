
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";

const API_URL = process.env.NEXT_PUBLIC_SERVER_URL;

const emptyForm = {
  itemName: "",
  description: "",
  price: "",
  category: "Pizza",
  image: "",
  location: "",
};

export default function VendorDashboard() {
  const { data: session } = useSession();

  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [imageUploading, setImageUploading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [imagePreview, setImagePreview] = useState("");
  const [premiumStatus, setPremiumStatus] = useState(null);

  // MongoDB state (written by the Stripe webhook) is authoritative.
  // The session value is only a fallback for older backend deployments.
  const isPremium = premiumStatus
    ? premiumStatus.isPremium === true
    : session?.user?.isPremium === true;

  // Load Vendor Menu
  const fetchMyMenu = async () => {
    try {
      setLoading(true);
      setError("");

      const [menuResponse, statusResponse] = await Promise.all([
        fetch(`${API_URL}/api/vendor/my-menu`, { credentials: "include" }),
        fetch(`${API_URL}/api/stripe/subscription-status`, {
          credentials: "include",
        }),
      ]);

      const data = await menuResponse.json();

      if (!menuResponse.ok) {
        throw new Error(data.message || "Failed to load menu.");
      }

      if (statusResponse.ok) {
        const statusData = await statusResponse.json();

        if (statusData.success) {
          setPremiumStatus(statusData);
        }
      }

      setMenuItems(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyMenu();
  }, []);

  // Form Input
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Upload Image to ImgBB
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.");
      e.target.value = "";
      return;
    }

    try {
      setImageUploading(true);

      const uploadData = new FormData();
      uploadData.append("image", file);

      const response = await fetch(
        `${API_URL}/api/upload/image`,
        {
          method: "POST",
          credentials: "include",
          body: uploadData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Image upload failed.");
      }

      if (!data.imageUrl) {
        throw new Error("Image URL was not received.");
      }

      setFormData((prev) => ({
        ...prev,
        image: data.imageUrl,
      }));

      setImagePreview(data.imageUrl);
      setMessage("Image uploaded successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setImageUploading(false);
      e.target.value = "";
    }
  };

  // Add or Update Menu Item
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.image) {
      setError("Please upload a pizza image first.");
      return;
    }

    try {
      setSubmitting(true);
      setMessage("");
      setError("");

      const isEditing = Boolean(editingId);

      const response = await fetch(
        isEditing
          ? `${API_URL}/api/vendor/menu/${editingId}`
          : `${API_URL}/api/vendor/menu`,
        {
          method: isEditing ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            ...formData,
            price: Number(formData.price),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Request failed.");
      }

      setMessage(
        isEditing
          ? "Menu updated! Waiting for admin approval."
          : "Pizza added! Waiting for admin approval."
      );

      setFormData(emptyForm);
      setImagePreview("");
      setEditingId(null);

      await fetchMyMenu();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Edit Menu Item
  const handleEdit = (item) => {
    setEditingId(item._id);

    setFormData({
      itemName: item.itemName || "",
      description: item.description || "",
      price: String(item.price || ""),
      category: item.category || "Pizza",
      image: item.image || "",
      location: item.location || "",
    });

    setImagePreview(item.image || "");
    setMessage("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Cancel Edit
  const cancelEdit = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setImagePreview("");
    setMessage("");
    setError("");
  };

  // Delete Menu Item
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this menu item?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(id);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/vendor/menu/${id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete item.");
      }

      setMessage("Menu item deleted successfully.");

      if (editingId === id) {
        cancelEdit();
      }

      await fetchMyMenu();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  };

  // Toggle Availability
  const handleAvailability = async (item) => {
    try {
      setActionLoading(item._id);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/vendor/menu/${item._id}/availability`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            isAvailable: !item.isAvailable,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Availability update failed.");
      }

      setMessage(data.message);
      await fetchMyMenu();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  };

  // Premium Checkout
  const handlePremiumUpgrade = async () => {
    try {
      setCheckoutLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/api/stripe/create-checkout-session`,
        {
          method: "POST",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.url) {
        throw new Error(
          data.message || "Unable to start Premium checkout."
        );
      }

      window.location.href = data.url;
    } catch (err) {
      setError(err.message);
      setCheckoutLoading(false);
    }
  };

  const getStatusStyle = (status) => {
    if (status === "approved") {
      return "bg-green-100 text-green-700";
    }

    if (status === "rejected") {
      return "bg-red-100 text-red-700";
    }

    return "bg-yellow-100 text-yellow-700";
  };

  return (
    <main className="min-h-screen bg-orange-50 px-4 py-10">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900">
              Vendor Dashboard
            </h1>
            <p className="mt-2 text-gray-600">
              Manage your PizzaHub menu items.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/vendor/orders"
              className="rounded-full bg-orange-600 px-6 py-3 font-semibold text-white shadow hover:bg-orange-700"
            >
              My Orders
            </Link>

            <Link
              href="/"
              className="rounded-full bg-white px-6 py-3 font-semibold text-orange-600 shadow hover:bg-orange-100"
            >
              Back to Home
            </Link>
          </div>
        </div>

        {/* Premium */}
        <section className="mb-10 rounded-3xl bg-white p-6 shadow-lg md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                Vendor Premium
              </h2>

              <p className="mt-2 text-gray-600">
                Get unlimited active menu items with Premium.
              </p>

              <p className="mt-3 text-lg font-bold text-orange-600">
                $4.99 / month
              </p>

              {premiumStatus?.subscriptionStatus && (
                <p className="mt-2 text-sm text-gray-500">
                  Subscription status: {premiumStatus.subscriptionStatus}
                </p>
              )}

              {isPremium && (
                <span className="mt-3 inline-block rounded-full bg-green-100 px-4 py-2 text-sm font-bold text-green-700">
                  Premium Active
                </span>
              )}
            </div>

            {isPremium ? (
              <div className="rounded-full bg-green-100 px-6 py-3 font-bold text-green-700">
                You are a Premium Vendor
              </div>
            ) : (
              <button
                type="button"
                onClick={handlePremiumUpgrade}
                disabled={checkoutLoading}
                className="rounded-full bg-orange-600 px-7 py-3 font-bold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                {checkoutLoading
                  ? "Connecting to Stripe..."
                  : "Upgrade to Premium"}
              </button>
            )}
          </div>

          <div className="mt-6 grid gap-4 border-t pt-5 sm:grid-cols-2">
            <div>
              <p className="font-semibold text-gray-800">
                Free Vendor
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Up to 3 active menu items.
              </p>
            </div>

            <div>
              <p className="font-semibold text-gray-800">
                Premium Vendor
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Unlimited active menu items.
              </p>
            </div>
          </div>
        </section>

        {/* Messages */}
        {error && (
          <p className="mb-6 rounded-xl bg-red-50 p-4 text-red-600">
            {error}
          </p>
        )}

        {message && (
          <p className="mb-6 rounded-xl bg-green-50 p-4 text-green-700">
            {message}
          </p>
        )}

        {/* Statistics */}
        <div className="mb-10 grid gap-5 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-gray-500">Total Items</p>
            <h2 className="mt-2 text-3xl font-bold text-gray-900">
              {menuItems.length}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-gray-500">Approved Items</p>
            <h2 className="mt-2 text-3xl font-bold text-green-600">
              {menuItems.filter((item) => item.status === "approved").length}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-gray-500">Pending Items</p>
            <h2 className="mt-2 text-3xl font-bold text-yellow-600">
              {menuItems.filter((item) => item.status === "pending").length}
            </h2>
          </div>
        </div>

        {/* Add / Edit Form */}
        <section className="mb-12 rounded-3xl bg-white p-6 shadow-lg md:p-8">
          <h2 className="mb-6 text-2xl font-bold text-gray-900">
            {editingId ? "Edit Menu Item" : "Add New Pizza"}
          </h2>

          <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-2">
            <input
              type="text"
              name="itemName"
              value={formData.itemName}
              onChange={handleChange}
              placeholder="Pizza Name"
              required
              className="rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-orange-500"
            />

            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleChange}
              placeholder="Price"
              min="1"
              step="any"
              required
              className="rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-orange-500"
            />

            <select
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-orange-500"
            >
              <option value="Pizza">Pizza</option>
              <option value="Burger">Burger</option>
              <option value="Pasta">Pasta</option>
              <option value="Drinks">Drinks</option>
              <option value="Dessert">Dessert</option>
            </select>

            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="Restaurant Location"
              required
              className="rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-orange-500"
            />

            {/* ImgBB Image Upload */}
            <div className="md:col-span-2">
              <label className="mb-2 block font-semibold text-gray-800">
                Upload Pizza Image
              </label>

              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={imageUploading}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 file:mr-4 file:rounded-lg file:border-0 file:bg-orange-600 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-orange-700"
              />

              <p className="mt-2 text-sm text-gray-500">
                Maximum image size: 5 MB.
              </p>

              {imageUploading && (
                <p className="mt-3 font-semibold text-orange-600">
                  Uploading image to ImgBB...
                </p>
              )}

              {imagePreview && (
                <div className="mt-4">
                  <p className="mb-2 font-semibold text-green-700">
                    Image Preview
                  </p>

                  <img
                    src={imagePreview}
                    alt="Pizza preview"
                    className="h-52 w-full max-w-sm rounded-xl border object-cover"
                  />

                  <p className="mt-2 break-all text-xs text-gray-500">
                    Image uploaded successfully.
                  </p>
                </div>
              )}
            </div>

            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Pizza Description"
              rows="4"
              required
              className="rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-orange-500 md:col-span-2"
            />

            <div className="flex flex-wrap gap-3 md:col-span-2">
              <button
                type="submit"
                disabled={submitting || imageUploading}
                className="rounded-full bg-orange-600 px-7 py-3 font-bold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                {submitting
                  ? "Please wait..."
                  : editingId
                    ? "Update Menu Item"
                    : "Add Pizza"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="rounded-full bg-gray-200 px-7 py-3 font-bold text-gray-700 hover:bg-gray-300"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        {/* My Menu Items */}
        <section>
          <h2 className="mb-6 text-2xl font-bold text-gray-900">
            My Menu Items
          </h2>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading your menu...
            </p>
          ) : menuItems.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center shadow">
              <p className="text-gray-500">
                You have not added any menu items yet.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {menuItems.map((item) => (
                <div
                  key={item._id}
                  className="overflow-hidden rounded-2xl bg-white shadow"
                >
                  <img
                    src={item.image}
                    alt={item.itemName}
                    className="h-52 w-full object-cover"
                  />

                  <div className="p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xl font-bold text-gray-900">
                        {item.itemName}
                      </h3>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${getStatusStyle(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <p className="mb-3 text-sm text-gray-500">
                      {item.description}
                    </p>

                    <p className="font-semibold text-orange-600">
                      ৳{item.price}
                    </p>

                    <p className="mt-2 text-sm text-gray-500">
                      Category: {item.category}
                    </p>

                    <p className="text-sm text-gray-500">
                      Location: {item.location}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t pt-4">
                      <span className="text-sm font-semibold text-gray-700">
                        Availability
                      </span>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          item.isAvailable
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {item.isAvailable ? "Available" : "Unavailable"}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        disabled={actionLoading === item._id}
                        className="rounded-xl bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(item._id)}
                        disabled={actionLoading === item._id}
                        className="rounded-xl bg-red-600 px-3 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {actionLoading === item._id
                          ? "Please wait..."
                          : "Delete"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAvailability(item)}
                        disabled={actionLoading === item._id}
                        className={`col-span-2 rounded-xl px-3 py-2 font-semibold text-white disabled:opacity-50 ${
                          item.isAvailable
                            ? "bg-gray-600 hover:bg-gray-700"
                            : "bg-green-600 hover:bg-green-700"
                        }`}
                      >
                        {actionLoading === item._id
                          ? "Please wait..."
                          : item.isAvailable
                            ? "Turn OFF Availability"
                            : "Turn ON Availability"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
