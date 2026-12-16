
"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";

const API_URL = process.env.NEXT_PUBLIC_SERVER_URL;

export default function Home() {
  const router = useRouter();

  const [pizzas, setPizzas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("All Pizza");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("All Locations");
  const [sortOrder, setSortOrder] = useState("default");

  const [cartCount, setCartCount] = useState(0);
  const [cartMessage, setCartMessage] = useState("");
  const [addingItem, setAddingItem] = useState("");

  const { data: session, isPending } = useSession();

  // Load Cart Count From MongoDB
  const updateCartCount = useCallback(async () => {
    if (!session?.user) {
      setCartCount(0);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/cart`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to load cart.");
      }

      const result = await response.json();
      const items = result.data || [];

      const count = items.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
      );

      setCartCount(count);
    } catch (error) {
      console.error("Cart count error:", error);
      setCartCount(0);
    }
  }, [session]);

  useEffect(() => {
    if (!isPending) {
      updateCartCount();
    }
  }, [isPending, updateCartCount]);

  // Add Pizza To MongoDB Cart
  const addToCart = async (pizza) => {
    if (isPending) return false;

    if (!session?.user) {
      router.push("/login");
      return false;
    }

    try {
      setAddingItem(String(pizza._id));

      const response = await fetch(`${API_URL}/api/cart`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          menuItemId: String(pizza._id),
          quantity: 1,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to add item.");
      }

      await updateCartCount();

      setCartMessage(`${pizza.itemName} added to cart!`);

      setTimeout(() => {
        setCartMessage("");
      }, 2500);

      return true;
    } catch (error) {
      console.error("Cart error:", error);
      setCartMessage(error.message || "Unable to add item to cart.");

      setTimeout(() => {
        setCartMessage("");
      }, 2500);

      return false;
    } finally {
      setAddingItem("");
    }
  };

  // Order Now
  const handleOrderNow = async (pizza) => {
    const success = await addToCart(pizza);

    if (success) {
      router.push("/checkout");
    }
  };

  // Fetch Approved Pizzas
  useEffect(() => {
    const fetchPizzas = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/api/menu`);

        if (!response.ok) {
          throw new Error("Failed to load pizzas.");
        }

        const result = await response.json();
        setPizzas(result.data || []);
      } catch (err) {
        console.error("Pizza loading error:", err);
        setError("Unable to load pizzas. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    fetchPizzas();
  }, []);

  // Categories
  const categories = [
    "All Pizza",
    ...new Set(pizzas.map((pizza) => pizza.category).filter(Boolean)),
  ];

  // Locations
  const locations = [
    "All Locations",
    ...new Set(pizzas.map((pizza) => pizza.location).filter(Boolean)),
  ];

  // Search, Category, Location and Sorting
  const filteredPizzas = pizzas
    .filter((pizza) => {
      const matchesSearch =
        pizza.itemName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        pizza.description?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesCategory =
        selectedCategory === "All Pizza" ||
        pizza.category === selectedCategory;

      const matchesLocation =
        selectedLocation === "All Locations" ||
        pizza.location === selectedLocation;

      return matchesSearch && matchesCategory && matchesLocation;
    })
    .sort((a, b) => {
      if (sortOrder === "low-to-high") {
        return Number(a.price) - Number(b.price);
      }

      if (sortOrder === "high-to-low") {
        return Number(b.price) - Number(a.price);
      }

      return 0;
    });

  // Clear All Filters
  const clearFilters = () => {
    setSearchTerm("");
    setSelectedCategory("All Pizza");
    setSelectedLocation("All Locations");
    setSortOrder("default");
  };

  return (
    <main className="min-h-screen bg-[#fffaf4] text-gray-900">

      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-orange-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">

          <Link href="/" className="text-2xl font-extrabold text-orange-600">
            🍕 PizzaHub
          </Link>

          <div className="hidden items-center gap-6 font-medium md:flex">
            <Link href="/" className="text-orange-600">Home</Link>
            <a href="#categories" className="hover:text-orange-600">Categories</a>
            <a href="#pizzas" className="hover:text-orange-600">Our Pizza</a>
            <a href="#about" className="hover:text-orange-600">About</a>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            <Link
              href="/cart"
              className="rounded-full border border-orange-500 px-4 py-2 font-semibold text-orange-600 hover:bg-orange-50"
            >
              🛒 Cart ({cartCount})
            </Link>

            {!isPending && session?.user?.role === "admin" && (
              <Link
                href="/admin/dashboard"
                className="rounded-full bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700"
              >
                Admin Dashboard
              </Link>
            )}

            {!isPending && session?.user?.role === "vendor" && (
              <Link
                href="/vendor/dashboard"
                className="rounded-full bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700"
              >
                Vendor Dashboard
              </Link>
            )}

            {!isPending && session?.user?.role === "customer" && (
              <Link
                href="/my-orders"
                className="rounded-full border border-orange-500 px-4 py-2 font-semibold text-orange-600 hover:bg-orange-50"
              >
                My Orders
              </Link>
            )}

            {!isPending && !session?.user && (
              <>
                <Link
                  href="/login"
                  className="rounded-full border border-orange-500 px-5 py-2 font-semibold text-orange-600 hover:bg-orange-50"
                >
                  Login
                </Link>

                <Link
                  href="/register"
                  className="hidden rounded-full bg-orange-600 px-5 py-2 font-semibold text-white hover:bg-orange-700 sm:block"
                >
                  Sign Up
                </Link>
              </>
            )}

            {!isPending && session?.user && (
              <Link
                href="/logout"
                className="rounded-full border border-red-500 px-5 py-2 font-semibold text-red-600 hover:bg-red-50"
              >
                Logout
              </Link>
            )}

          </div>
        </div>
      </nav>

      {/* Cart Message */}
      {cartMessage && (
        <div className="fixed right-5 top-24 z-[60] rounded-lg bg-green-600 px-5 py-3 font-semibold text-white shadow-lg">
          {cartMessage}
        </div>
      )}

      {/* Hero Section */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 md:grid-cols-2 md:py-24">

        <div>
          <span className="rounded-full bg-orange-100 px-4 py-2 text-sm font-bold text-orange-700">
            🍕 Fresh & Delicious Pizza
          </span>

          <h1 className="mt-7 text-5xl font-extrabold leading-tight md:text-6xl">
            Enjoy Your
            <span className="block text-orange-600">
              Favorite Pizza
            </span>
            Anytime!
          </h1>

          <p className="mt-6 max-w-lg text-lg leading-8 text-gray-600">
            Discover delicious pizzas from your favorite restaurants.
            Order your favorite flavor and enjoy every bite!
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <a
              href="#pizzas"
              className="rounded-full bg-orange-600 px-8 py-4 font-bold text-white shadow-lg shadow-orange-200 hover:bg-orange-700"
            >
              Explore Pizza →
            </a>

            <Link
              href="/register"
              className="rounded-full border-2 border-orange-500 px-8 py-4 font-bold text-orange-600 hover:bg-orange-50"
            >
              Join PizzaHub
            </Link>
          </div>

          <div className="mt-10 flex gap-8">
            <div>
              <h3 className="text-2xl font-extrabold">{pizzas.length}+</h3>
              <p className="text-sm text-gray-500">Pizza Choices</p>
            </div>

            <div>
              <h3 className="text-2xl font-extrabold">Fresh</h3>
              <p className="text-sm text-gray-500">Every Day</p>
            </div>

            <div>
              <h3 className="text-2xl font-extrabold">Easy</h3>
              <p className="text-sm text-gray-500">Online Ordering</p>
            </div>
          </div>
        </div>

        <div className="flex min-h-[350px] items-center justify-center rounded-[40px] bg-gradient-to-br from-orange-100 to-orange-300 p-8">
          <div className="text-center">
            <div className="text-[180px] drop-shadow-xl">🍕</div>
            <p className="text-2xl font-extrabold text-orange-900">
              Happiness in Every Slice!
            </p>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-5">

          <div className="text-center">
            <p className="font-bold uppercase tracking-widest text-orange-600">
              Explore Menu
            </p>

            <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">
              Our Categories
            </h2>

            <p className="mt-3 text-gray-500">
              Find your favorite pizza category.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`rounded-2xl border p-5 text-center transition hover:-translate-y-1 hover:shadow-lg ${
                  selectedCategory === category
                    ? "border-orange-500 bg-orange-100"
                    : "border-orange-100 bg-[#fffaf4]"
                }`}
              >
                <div className="text-4xl">
                  {category === "All Pizza" ? "🍕" : "🧀"}
                </div>

                <h3 className="mt-3 font-bold">{category}</h3>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Pizzas */}
      <section id="pizzas" className="mx-auto max-w-7xl px-5 py-20">

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-bold uppercase tracking-widest text-orange-600">
              Our Menu
            </p>

            <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">
              Featured Pizzas
            </h2>

            <p className="mt-3 text-gray-500">
              Choose your favorite flavor.
            </p>
          </div>

          <Link
            href="/cart"
            className="font-bold text-orange-600 hover:text-orange-800"
          >
            View Cart →
          </Link>
        </div>

        {/* Search and Filter Section */}
        <div className="mt-10 rounded-3xl border border-orange-100 bg-white p-5 shadow-sm">

          <h3 className="mb-5 text-xl font-extrabold">
            🔍 Find Your Favorite Pizza
          </h3>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">

            {/* Search */}
            <div>
              <label className="mb-2 block text-sm font-bold">
                Search Pizza
              </label>

              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by pizza name..."
                className="w-full rounded-xl border border-orange-200 px-4 py-3 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            {/* Category Filter */}
            <div>
              <label className="mb-2 block text-sm font-bold">
                Category
              </label>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full rounded-xl border border-orange-200 bg-white px-4 py-3 outline-none focus:border-orange-500"
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            {/* Location Filter */}
            <div>
              <label className="mb-2 block text-sm font-bold">
                Location
              </label>

              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full rounded-xl border border-orange-200 bg-white px-4 py-3 outline-none focus:border-orange-500"
              >
                {locations.map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
              </select>
            </div>

            {/* Price Sorting */}
            <div>
              <label className="mb-2 block text-sm font-bold">
                Sort By Price
              </label>

              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full rounded-xl border border-orange-200 bg-white px-4 py-3 outline-none focus:border-orange-500"
              >
                <option value="default">Default</option>
                <option value="low-to-high">Price: Low to High</option>
                <option value="high-to-low">Price: High to Low</option>
              </select>
            </div>

          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">

            <p className="text-sm font-medium text-gray-500">
              {filteredPizzas.length} pizza(s) found
            </p>

            <button
              onClick={clearFilters}
              className="rounded-full border border-orange-500 px-5 py-2 text-sm font-bold text-orange-600 transition hover:bg-orange-50"
            >
              Clear Filters
            </button>

          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="py-20 text-center">
            <p className="text-xl font-bold text-orange-600">
              Loading delicious pizzas...
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="py-20 text-center">
            <p className="font-semibold text-red-500">{error}</p>
          </div>
        )}

        {/* Pizza Cards */}
        {!loading && !error && (
          <>
            {filteredPizzas.length === 0 ? (
              <div className="py-20 text-center">
                <div className="text-6xl">🍕</div>

                <h3 className="mt-5 text-2xl font-bold">
                  No Pizzas Found
                </h3>

                <p className="mt-3 text-gray-500">
                  Try another search or change your filters.
                </p>

                <button
                  onClick={clearFilters}
                  className="mt-5 rounded-full bg-orange-600 px-6 py-3 font-bold text-white hover:bg-orange-700"
                >
                  Show All Pizzas
                </button>
              </div>
            ) : (
              <div className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">

                {filteredPizzas.map((pizza) => (
                  <div
                    key={pizza._id}
                    className="overflow-hidden rounded-3xl border border-orange-100 bg-white shadow-sm transition hover:-translate-y-2 hover:shadow-xl"
                  >
                    <div className="flex h-52 items-center justify-center overflow-hidden bg-gradient-to-br from-orange-100 to-orange-200">

                      {pizza.image ? (
                        <img
                          src={pizza.image}
                          alt={pizza.itemName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-8xl">🍕</span>
                      )}

                    </div>

                    <div className="p-6">

                      <p className="text-sm font-semibold text-orange-600">
                        {pizza.category}
                      </p>

                      <h3 className="mt-2 text-xl font-extrabold">
                        {pizza.itemName}
                      </h3>

                      <p className="mt-3 min-h-12 text-sm leading-6 text-gray-500">
                        {pizza.description}
                      </p>

                      <p className="mt-3 text-sm text-gray-500">
                        📍 {pizza.location}
                      </p>

                      <div className="mt-5 flex items-center justify-between">

                        <p className="text-2xl font-extrabold text-orange-600">
                          ৳{pizza.price}
                        </p>

                        <button
                          onClick={() => addToCart(pizza)}
                          disabled={addingItem === String(pizza._id)}
                          className="rounded-full bg-orange-600 px-5 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {addingItem === String(pizza._id)
                            ? "Adding..."
                            : "Add to Cart"}
                        </button>

                      </div>

                      <button
                        onClick={() => handleOrderNow(pizza)}
                        disabled={addingItem === String(pizza._id)}
                        className="mt-4 w-full rounded-full border-2 border-orange-500 px-5 py-3 text-sm font-bold text-orange-600 hover:bg-orange-50 disabled:opacity-60"
                      >
                        Order Now
                      </button>

                    </div>
                  </div>
                ))}

              </div>
            )}
          </>
        )}

      </section>

      {/* About */}
      <section id="about" className="bg-orange-600 py-16 text-white">
        <div className="mx-auto max-w-5xl px-5 text-center">

          <h2 className="text-3xl font-extrabold md:text-4xl">
            Ready for Your Next Pizza?
          </h2>

          <p className="mx-auto mt-5 max-w-2xl leading-7 text-orange-100">
            Join PizzaHub and discover delicious food from different
            restaurants. Your next favorite pizza is waiting for you!
          </p>

          <Link
            href="/register"
            className="mt-8 inline-block rounded-full bg-white px-8 py-4 font-bold text-orange-600 hover:bg-orange-50"
          >
            Get Started →
          </Link>

        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-950 px-5 py-8 text-center text-gray-400">

        <h2 className="text-2xl font-extrabold text-white">
          🍕 PizzaHub
        </h2>

        <p className="mt-3 text-sm">
          Delicious pizza, happy moments.
        </p>

        <div className="mt-4 flex justify-center gap-5 text-sm">
          <Link href="/cart" className="hover:text-white">
            Cart
          </Link>

          <Link href="/my-orders" className="hover:text-white">
            My Orders
          </Link>

          <Link href="/checkout" className="hover:text-white">
            Checkout
          </Link>
        </div>

        <p className="mt-5 text-xs">
          © 2026 PizzaHub. All rights reserved.
        </p>

      </footer>

    </main>
  );
}
