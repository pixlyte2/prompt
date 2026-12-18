import { useEffect, useState } from "react";
import { Pencil, Trash2, Plus, Tag, Search, ArrowUpDown, Layers, ExternalLink } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../services/api";
import ConfirmModal from "./ConfirmModal";
import useLoading from "../hooks/useLoading";
import PageSectionLoader from "./PageSectionLoader";

function tagsToInput(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return "";
  return tags.join(", ");
}

function emptyForm() {
  return {
    channelId: "",
    productId: "",
    productLink: "",
    comments: "",
    tags: "",
  };
}

export default function ChannelTaggedProductManager() {
  const [channels, setChannels] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedChannelFilter, setSelectedChannelFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });

  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState(emptyForm());

  const [editingProduct, setEditingProduct] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm());

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);

  const [loading, setLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const { startLoading, stopLoading, isLoading } = useLoading();

  const loadData = async () => {
    try {
      startLoading("page");
      const [channelsRes, productsRes] = await Promise.all([
        api.get("/channels"),
        api.get("/channel-tagged-products"),
      ]);
      setChannels(channelsRes.data || []);
      setProducts(productsRes.data || []);
    } catch {
      toast.error("Failed to load tagged products");
    } finally {
      stopLoading("page");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetAddForm = () => {
    setShowAddModal(false);
    setForm(emptyForm());
  };

  const openAdd = () => {
    setForm({ ...emptyForm(), channelId: selectedChannelFilter || "" });
    setShowAddModal(true);
  };

  const createProduct = async () => {
    if (!form.channelId) return toast.error("Select a channel");
    if (!form.productId.trim()) return toast.error("Product ID required");
    if (!form.productLink.trim()) return toast.error("Product link required");
    try {
      setLoading(true);
      const res = await api.post("/channel-tagged-products", {
        channelId: form.channelId,
        productId: form.productId.trim(),
        productLink: form.productLink.trim(),
        comments: form.comments.trim(),
        tags: form.tags,
      });
      setProducts((prev) => [res.data, ...prev]);
      resetAddForm();
      toast.success("Product added");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add product");
    } finally {
      setLoading(false);
    }
  };

  const openEdit = (p) => {
    setEditingProduct(p);
    setEditForm({
      channelId: p.channelId?._id || p.channelId || "",
      productId: p.productId || "",
      productLink: p.productLink || "",
      comments: p.comments || "",
      tags: tagsToInput(p.tags),
    });
  };

  const saveEdit = async () => {
    if (!editForm.channelId) return toast.error("Select a channel");
    if (!editForm.productId.trim()) return toast.error("Product ID required");
    if (!editForm.productLink.trim()) return toast.error("Product link required");
    try {
      setLoading(true);
      const res = await api.put(`/channel-tagged-products/${editingProduct._id}`, {
        channelId: editForm.channelId,
        productId: editForm.productId.trim(),
        productLink: editForm.productLink.trim(),
        comments: editForm.comments.trim(),
        tags: editForm.tags,
      });
      setProducts((prev) =>
        prev.map((item) => (item._id === editingProduct._id ? res.data : item))
      );
      setEditingProduct(null);
      toast.success("Product updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update");
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = async () => {
    try {
      setDeleteLoading(true);
      await api.delete(`/channel-tagged-products/${productToDelete._id}`);
      setProducts((prev) => prev.filter((p) => p._id !== productToDelete._id));
      toast.success("Product deleted");
      setDeleteModalOpen(false);
    } catch {
      toast.error("Failed to delete");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const filteredProducts = products
    .filter((p) => {
      if (selectedChannelFilter) {
        const id = p.channelId?._id || p.channelId;
        if (String(id) !== String(selectedChannelFilter)) return false;
      }
      const tagStr = Array.isArray(p.tags) ? p.tags.join(" ") : "";
      const hay = `${p.channelId?.name || ""} ${p.productId || ""} ${p.productLink || ""} ${p.comments || ""} ${tagStr}`.toLowerCase();
      return hay.includes(searchTerm.toLowerCase());
    })
    .sort((a, b) => {
      if (!sortConfig.key) return 0;
      if (sortConfig.key === "createdAt") {
        const d = new Date(a.createdAt) - new Date(b.createdAt);
        return sortConfig.direction === "asc" ? d : -d;
      }
      if (sortConfig.key === "channel") {
        const cmp = (a.channelId?.name || "").localeCompare(b.channelId?.name || "");
        return sortConfig.direction === "asc" ? cmp : -cmp;
      }
      if (sortConfig.key === "productId") {
        const cmp = (a.productId || "").localeCompare(b.productId || "");
        return sortConfig.direction === "asc" ? cmp : -cmp;
      }
      if (sortConfig.key === "tags") {
        const cmp = (a.tags || []).join(", ").localeCompare((b.tags || []).join(", "));
        return sortConfig.direction === "asc" ? cmp : -cmp;
      }
      return 0;
    });

  const productFormFields = (values, setValues, { autoFocusChannel = false } = {}) => (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          Channel
        </label>
        <select
          value={values.channelId}
          onChange={(e) => setValues((prev) => ({ ...prev, channelId: e.target.value }))}
          className="buffer-input text-sm"
          autoFocus={autoFocusChannel}
        >
          <option value="" disabled>
            Select channel
          </option>
          {channels.map((ch) => (
            <option key={ch._id} value={ch._id}>
              {ch.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          Product ID
        </label>
        <input
          value={values.productId}
          onChange={(e) => setValues((prev) => ({ ...prev, productId: e.target.value }))}
          placeholder="e.g. SKU-12345"
          className="buffer-input text-sm"
          autoFocus={!autoFocusChannel}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          Product link
        </label>
        <input
          type="url"
          value={values.productLink}
          onChange={(e) => setValues((prev) => ({ ...prev, productLink: e.target.value }))}
          placeholder="https://..."
          className="buffer-input text-sm"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          Comments
        </label>
        <textarea
          value={values.comments}
          onChange={(e) => setValues((prev) => ({ ...prev, comments: e.target.value }))}
          rows={3}
          placeholder="Optional notes about this product..."
          className="buffer-input text-sm resize-y min-h-[72px]"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          Tags
        </label>
        <input
          value={values.tags}
          onChange={(e) => setValues((prev) => ({ ...prev, tags: e.target.value }))}
          placeholder="tag1, tag2, tag3"
          className="buffer-input text-sm"
        />
        <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
          Enter multiple tags separated by commas.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full">
      <PageSectionLoader show={isLoading("page")} />

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <div className="w-full sm:w-48">
          <select
            value={selectedChannelFilter}
            onChange={(e) => setSelectedChannelFilter(e.target.value)}
            className="buffer-input text-sm py-2"
            aria-label="Filter by channel"
          >
            <option value="">All channels</option>
            {channels.map((ch) => (
              <option key={ch._id} value={ch._id}>
                {ch.name}
              </option>
            ))}
          </select>
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="buffer-input pl-9 py-2 text-sm"
          />
        </div>
        <button
          onClick={openAdd}
          className="buffer-button-primary flex items-center gap-1.5 text-sm py-2 sm:ml-auto"
        >
          <Plus size={16} /> Add Product
        </button>
      </div>

      <div className="buffer-card flex-1 overflow-hidden flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white dark:bg-gray-800 z-10">
              <tr className="border-b border-gray-100 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider">
                <th
                  className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => handleSort("channel")}
                >
                  <span className="inline-flex items-center gap-1">
                    Channel <ArrowUpDown size={12} />
                  </span>
                </th>
                <th
                  className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => handleSort("productId")}
                >
                  <span className="inline-flex items-center gap-1">
                    Product ID <ArrowUpDown size={12} />
                  </span>
                </th>
                <th className="px-4 py-3 text-left font-medium">Link</th>
                <th className="px-4 py-3 text-left font-medium">Comments</th>
                <th
                  className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => handleSort("tags")}
                >
                  <span className="inline-flex items-center gap-1">
                    Tags <ArrowUpDown size={12} />
                  </span>
                </th>
                <th
                  className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => handleSort("createdAt")}
                >
                  <span className="inline-flex items-center gap-1">
                    Created <ArrowUpDown size={12} />
                  </span>
                </th>
                <th className="px-4 py-3 text-right font-medium w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => (
                <tr
                  key={p._id}
                  className="border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 group"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                        <Layers size={14} className="text-blue-600 dark:text-blue-400" />
                      </div>
                      <span className="font-medium text-gray-900 dark:text-gray-100">
                        {p.channelId?.name || "—"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs tabular-nums text-gray-800 dark:text-gray-200">
                      {p.productId}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-[160px]">
                    {p.productLink ? (
                      <a
                        href={p.productLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary-500 hover:underline truncate max-w-full"
                        title={p.productLink}
                      >
                        <ExternalLink size={12} className="flex-shrink-0" />
                        <span className="truncate">Open</span>
                      </a>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 max-w-[180px]">
                    {p.comments ? (
                      <span
                        className="text-xs text-gray-700 dark:text-gray-300 line-clamp-2"
                        title={p.comments}
                      >
                        {p.comments}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 max-w-[200px]">
                    {Array.isArray(p.tags) && p.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {p.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary-50 dark:bg-primary-950/25 text-primary-700 dark:text-primary-400 border border-primary-200/70 dark:border-primary-800/50"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                    {new Date(p.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100">
                      <button
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-md text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => {
                          setProductToDelete(p);
                          setDeleteModalOpen(true);
                        }}
                        className="p-1.5 rounded-md text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredProducts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-500">
              <Tag size={32} className="mb-2" />
              <p className="text-sm font-medium">No tagged products found</p>
              <p className="text-xs mt-1">
                {selectedChannelFilter
                  ? "Add a product for this channel"
                  : "Select a channel and add tagged products"}
              </p>
            </div>
          )}
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-gray-100 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                New Tagged Product
              </h3>
            </div>
            <div className="p-5">{productFormFields(form, setForm, { autoFocusChannel: true })}</div>
            <div className="px-5 pb-5 flex justify-end gap-2">
              <button onClick={resetAddForm} className="buffer-button-secondary text-sm py-2">
                Cancel
              </button>
              <button
                onClick={createProduct}
                disabled={loading}
                className="buffer-button-primary text-sm py-2 flex items-center gap-1.5"
              >
                {loading ? (
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Plus size={14} />
                )}
                {loading ? "Saving..." : "Add Product"}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingProduct && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-gray-100 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Edit Tagged Product
              </h3>
            </div>
            <div className="p-5">{productFormFields(editForm, setEditForm)}</div>
            <div className="px-5 pb-5 flex justify-end gap-2">
              <button
                onClick={() => setEditingProduct(null)}
                className="buffer-button-secondary text-sm py-2"
              >
                Cancel
              </button>
              <button
                onClick={saveEdit}
                disabled={loading}
                className="buffer-button-primary text-sm py-2 flex items-center gap-1.5"
              >
                {loading && (
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {loading ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Tagged Product"
        message={`Delete product "${productToDelete?.productId}"? This can't be undone.`}
        confirmText="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
        loading={deleteLoading}
        danger
      />
    </div>
  );
}
