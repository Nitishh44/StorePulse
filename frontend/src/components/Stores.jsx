import { useEffect, useState } from "react";
import API from "../services/api";
import "./Stores.css";

const PAGE_SIZE = 10;

function Stores() {
  const [stores, setStores] = useState([]);
  const [totalStores, setTotalStores] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sort, setSort] = useState({ key: "name", direction: "asc" });

  const [form, setForm] = useState({
    name: "",
    email: "",
    address: "",
    owner_id: "",
  });

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;

    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 250);

    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    let active = true;

    API.get("/users", {
      params: {
        role: "STORE_OWNER",
        limit: 100,
        sortBy: "name",
        sortOrder: "asc",
      },
    })
      .then((userResponse) => {
        if (active) {
          setOwners(userResponse.data.users || []);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.message || "Failed to load store owners."
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    API.get("/stores", {
      params: {
        search: debouncedSearch || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
        page,
        limit: PAGE_SIZE,
      },
    })
      .then((storeResponse) => {
        if (!active) return;

        const rows = storeResponse.data.stores || [];
        const pagination = storeResponse.data.pagination;

        setStores(rows);
        setTotalStores(pagination?.total ?? rows.length);
        setTotalPages(Math.max(1, pagination?.totalPages ?? 1));
        setError("");
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.message || "Failed to load stores."
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [debouncedSearch, sort.key, sort.direction, page, refreshKey]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      await API.post("/stores", {
        ...form,
        owner_id: Number(form.owner_id),
      });

      setMessage("Store created successfully!");
      setForm({ name: "", email: "", address: "", owner_id: "" });
      setShowForm(false);
      setPage(1);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to create store."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSort = (key) => {
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
    setPage(1);
  };

  const sortIndicator = (key) =>
    sort.key === key ? (sort.direction === "asc" ? "↑" : "↓") : "↕";

  return (
    <div className="stores-page">
      <div className="stores-header">
        <div>
          <h2>Store Management</h2>
          <p>Manage and monitor all registered stores.</p>
        </div>

        <div className="stores-actions">
          <div className="stores-count">
            {totalStores} Total Stores
          </div>

          <button
            type="button"
            className="add-store-button"
            onClick={() => {
              setShowForm(!showForm);
              setMessage("");
            }}
          >
            + Add Store
          </button>
        </div>
      </div>

      {message && <p className="store-feedback" role="status">{message}</p>}
      {error && <p className="store-error" role="alert">{error}</p>}

      {showForm && (
        <form className="add-store-form" onSubmit={handleSubmit}>
          <h3>Add New Store</h3>

          <label htmlFor="store-name">Store Name</label>
          <input
            id="store-name"
            name="name"
            value={form.name}
            onChange={handleChange}
            minLength={20}
            maxLength={60}
            placeholder="Enter store name"
            required
          />

          <label htmlFor="store-email">Email Address</label>
          <input
            id="store-email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="store@example.com"
            required
          />

          <label htmlFor="store-address">Address</label>
          <textarea
            id="store-address"
            name="address"
            value={form.address}
            onChange={handleChange}
            maxLength={400}
            placeholder="Enter store address"
            required
          />

          <label htmlFor="store-owner">Store Owner</label>
          <select
            id="store-owner"
            name="owner_id"
            value={form.owner_id}
            onChange={handleChange}
            required
          >
            <option value="">Select Store Owner</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name} ({owner.email})
              </option>
            ))}
          </select>

          <button type="submit" disabled={saving}>
            {saving ? "Creating..." : "Create Store"}
          </button>
        </form>
      )}

      <div className="stores-toolbar">
        <input
          type="text"
          aria-label="Search stores by name, email, address, or owner"
          placeholder="Search by store name, email, address or owner..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="stores-table-card" aria-busy={loading}>
        {loading && stores.length === 0 ? (
          <p className="stores-message" role="status">Loading stores...</p>
        ) : (
          <>
            <table className="stores-table">
              <thead>
                <tr>
                  {[
                    ["name", "Store Name"],
                    ["email", "Email"],
                    ["address", "Address"],
                    ["owner_name", "Owner"],
                    ["average_rating", "Rating"],
                  ].map(([key, label]) => (
                    <th
                      key={key}
                      aria-sort={
                        sort.key === key
                          ? sort.direction === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button
                        type="button"
                        className="table-sort-button"
                        onClick={() => handleSort(key)}
                      >
                        {label}<span aria-hidden="true">{sortIndicator(key)}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {stores.length > 0 ? (
                  stores.map((store) => (
                    <tr key={store.id}>
                      <td className="store-name">{store.name}</td>
                      <td>{store.email || "—"}</td>
                      <td>{store.address || "—"}</td>
                      <td>{store.owner_name || "—"}</td>
                      <td>
                        <span className="store-rating">
                          ★ {store.average_rating ?? store.avg_rating ?? "—"}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="stores-message">
                      No stores found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="pagination-bar" role="navigation" aria-label="Stores pagination">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <span>Page {page} of {totalPages}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, current + 1))
                  }
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default Stores;