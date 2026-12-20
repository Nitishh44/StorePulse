import { useEffect, useState } from "react";
import API from "../services/api";
import "./UserDashboard.css";

const PAGE_SIZE = 12;

function UserDashboard() {
  const [stores, setStores] = useState([]);
  const [totalStores, setTotalStores] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState({ key: "name", direction: "asc" });
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [ratings, setRatings] = useState({});
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(null);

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

    API.get("/stores/user", {
      params: {
        search: debouncedSearch || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
        page,
        limit: PAGE_SIZE,
      },
    })
      .then((response) => {
        if (!active) return;

        const rows = response.data.stores || [];
        const pagination = response.data.pagination;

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

  const submitRating = async (storeId) => {
    const rating = Number(ratings[storeId]);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setMessageType("error");
      setMessage("Please select a rating from 1 to 5.");
      return;
    }

    try {
      setSubmitting(storeId);
      setMessage("");
      setMessageType("success");

      const response = await API.post("/ratings", {
        store_id: storeId,
        rating,
      });

      setMessage(
        response.data.message || "Rating submitted successfully!"
      );
      setMessageType("success");

      setRatings((previous) => {
        const updated = { ...previous };
        delete updated[storeId];
        return updated;
      });
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setMessageType("error");
      setMessage(
        err.response?.data?.message || "Failed to submit rating."
      );
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="user-stores-page">
      <div className="user-stores-header">
        <div>
          <h2>Explore Stores</h2>
          <p>Discover stores and share your experience.</p>
        </div>

        <span className="user-store-count">
          {totalStores} Stores Available
        </span>
      </div>

      <div className="user-stores-toolbar">
        <input
          className="user-store-search"
          type="search"
          aria-label="Search stores by name or address"
          placeholder="Search by store name or address..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          className="sort-select"
          aria-label="Sort stores"
          value={`${sort.key}:${sort.direction}`}
          onChange={(e) => {
            const [key, direction] = e.target.value.split(":");
            setSort({ key, direction });
            setPage(1);
          }}
        >
          <option value="name:asc">Name (A–Z)</option>
          <option value="averageRating:desc">Highest Rated</option>
          <option value="totalRatings:desc">Most Rated</option>
          <option value="id:desc">Newest</option>
        </select>
      </div>

      {message && (
        <p className={`user-rating-message ${messageType}`} role={messageType === "error" ? "alert" : "status"}>{message}</p>
      )}

      {error && (
        <p className="user-rating-message error" role="alert">{error}</p>
      )}

      {loading && stores.length === 0 ? (
        <p className="user-loading-state" role="status">Loading stores...</p>
      ) : (
        <>
          <div className="user-store-grid" aria-busy={loading}>
            {stores.map((store) => {
              const averageRating = Number(store.averageRating ?? 0);
              const totalRatings = Number(store.totalRatings ?? 0);
              const myRating = Number(store.myRating ?? 0);

              return (
                <div className="user-store-card" key={store.id}>
                  <div className="user-store-icon">⌂</div>

                  <h3>{store.name}</h3>

                  <p className="user-store-address">
                    {store.address}
                  </p>

                  <div className="user-store-rating">
                    <span>★</span>
                    {averageRating.toFixed(1)}
                    <small>({totalRatings} ratings)</small>
                  </div>

                  <div className="rating-section">
                    <label>Your Rating</label>

                    <div
                      className="rating-options"
                      role="group"
                      aria-label={`Choose your rating for ${store.name}`}
                    >
                      {[1, 2, 3, 4, 5].map((number) => (
                        <button
                          type="button"
                          key={number}
                          className={
                            Number(ratings[store.id] ?? myRating) >= number
                              ? "rating-star selected"
                              : "rating-star"
                          }
                          onClick={() =>
                            setRatings((previous) => ({
                              ...previous,
                              [store.id]: number,
                            }))
                          }
                          aria-label={`Rate ${store.name} ${number} out of 5`}
                          aria-pressed={Number(ratings[store.id] ?? myRating) === number}
                        >
                          ★
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="submit-rating-button"
                      disabled={submitting === store.id}
                      onClick={() => submitRating(store.id)}
                    >
                      {submitting === store.id
                        ? "Saving..."
                        : myRating
                        ? "Update Rating"
                        : "Submit Rating"}
                    </button>
                  </div>
                </div>
              );
            })}

            {stores.length === 0 && (
              <div className="empty-stores-state">
                <span aria-hidden="true">⌕</span>
                <strong>{debouncedSearch ? "No matching stores" : "No stores available yet"}</strong>
                <p>{debouncedSearch ? "Try another store name or address." : "Stores will appear here once an administrator adds them."}</p>
              </div>
            )}
          </div>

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
  );
}

export default UserDashboard;