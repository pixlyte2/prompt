import { useEffect, useState } from "react";
import { Pencil, Trash2, Plus, MessageSquareText, Search, ArrowUpDown, Layers } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../services/api";
import ConfirmModal from "./ConfirmModal";
import useLoading from "../hooks/useLoading";
import PageSectionLoader from "./PageSectionLoader";

export default function ChannelCommentManager() {
  const [channels, setChannels] = useState([]);
  const [comments, setComments] = useState([]);
  const [selectedChannelFilter, setSelectedChannelFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });

  const [showAddModal, setShowAddModal] = useState(false);
  const [channelId, setChannelId] = useState("");
  const [text, setText] = useState("");

  const [editingComment, setEditingComment] = useState(null);
  const [editChannelId, setEditChannelId] = useState("");
  const [editText, setEditText] = useState("");

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [commentToDelete, setCommentToDelete] = useState(null);

  const [loading, setLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const { startLoading, stopLoading, isLoading } = useLoading();

  const loadData = async () => {
    try {
      startLoading("page");
      const [channelsRes, commentsRes] = await Promise.all([
        api.get("/channels"),
        api.get("/channel-comments"),
      ]);
      setChannels(channelsRes.data || []);
      setComments(commentsRes.data || []);
    } catch {
      toast.error("Failed to load comments");
    } finally {
      stopLoading("page");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetAddForm = () => {
    setShowAddModal(false);
    setChannelId(selectedChannelFilter || "");
    setText("");
  };

  const openAdd = () => {
    setChannelId(selectedChannelFilter || "");
    setText("");
    setShowAddModal(true);
  };

  const createComment = async () => {
    if (!channelId) return toast.error("Select a channel");
    if (!text.trim()) return toast.error("Comment text required");
    try {
      setLoading(true);
      const res = await api.post("/channel-comments", {
        channelId,
        text: text.trim(),
      });
      setComments((prev) => [res.data, ...prev]);
      resetAddForm();
      toast.success("Comment added");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add comment");
    } finally {
      setLoading(false);
    }
  };

  const openEdit = (c) => {
    setEditingComment(c);
    setEditChannelId(c.channelId?._id || c.channelId || "");
    setEditText(c.text || "");
  };

  const saveEdit = async () => {
    if (!editChannelId) return toast.error("Select a channel");
    if (!editText.trim()) return toast.error("Comment text required");
    try {
      setLoading(true);
      const res = await api.put(`/channel-comments/${editingComment._id}`, {
        channelId: editChannelId,
        text: editText.trim(),
      });
      setComments((prev) =>
        prev.map((item) => (item._id === editingComment._id ? res.data : item))
      );
      setEditingComment(null);
      toast.success("Comment updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update");
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = async () => {
    try {
      setDeleteLoading(true);
      await api.delete(`/channel-comments/${commentToDelete._id}`);
      setComments((prev) => prev.filter((c) => c._id !== commentToDelete._id));
      toast.success("Comment deleted");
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

  const filteredComments = comments
    .filter((c) => {
      if (selectedChannelFilter) {
        const id = c.channelId?._id || c.channelId;
        if (String(id) !== String(selectedChannelFilter)) return false;
      }
      const hay = `${c.channelId?.name || ""} ${c.text || ""}`.toLowerCase();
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
      if (sortConfig.key === "text") {
        const cmp = (a.text || "").localeCompare(b.text || "");
        return sortConfig.direction === "asc" ? cmp : -cmp;
      }
      return 0;
    });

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
            placeholder="Search comments..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="buffer-input pl-9 py-2 text-sm"
          />
        </div>
        <button
          onClick={openAdd}
          className="buffer-button-primary flex items-center gap-1.5 text-sm py-2 sm:ml-auto"
        >
          <Plus size={16} /> Add Comment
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
                  onClick={() => handleSort("text")}
                >
                  <span className="inline-flex items-center gap-1">
                    Comment <ArrowUpDown size={12} />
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
              {filteredComments.map((c) => (
                <tr
                  key={c._id}
                  className="border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 group"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                        <Layers size={14} className="text-blue-600 dark:text-blue-400" />
                      </div>
                      <span className="font-medium text-gray-900 dark:text-gray-100">
                        {c.channelId?.name || "—"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 max-w-md">
                    <span
                      className="text-sm text-gray-700 dark:text-gray-300 line-clamp-2"
                      title={c.text}
                    >
                      {c.text}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                    {new Date(c.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100">
                      <button
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded-md text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => {
                          setCommentToDelete(c);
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
          {filteredComments.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-500">
              <MessageSquareText size={32} className="mb-2" />
              <p className="text-sm font-medium">No comments found</p>
              <p className="text-xs mt-1">
                {selectedChannelFilter
                  ? "Add a comment for this channel"
                  : "Select a channel and add comments"}
              </p>
            </div>
          )}
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-sm shadow-xl">
            <div className="p-5 border-b border-gray-100 dark:border-gray-700">
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                New Comment
              </h3>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Channel
                </label>
                <select
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  className="buffer-input text-sm"
                  autoFocus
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
                  Comment
                </label>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={4}
                  placeholder="Add a comment for this channel..."
                  className="buffer-input text-sm resize-y min-h-[96px]"
                />
              </div>
            </div>
            <div className="px-5 pb-5 flex justify-end gap-2">
              <button onClick={resetAddForm} className="buffer-button-secondary text-sm py-2">
                Cancel
              </button>
              <button
                onClick={createComment}
                disabled={loading}
                className="buffer-button-primary text-sm py-2 flex items-center gap-1.5"
              >
                {loading ? (
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Plus size={14} />
                )}
                {loading ? "Saving..." : "Add Comment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingComment && (
        <ConfirmModal
          isOpen={true}
          title="Edit Comment"
          message={
            <div className="mt-2 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Channel
                </label>
                <select
                  value={editChannelId}
                  onChange={(e) => setEditChannelId(e.target.value)}
                  className="buffer-input text-sm"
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
                  Comment
                </label>
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={4}
                  className="buffer-input text-sm resize-y min-h-[96px]"
                  autoFocus
                />
              </div>
            </div>
          }
          confirmText="Save"
          onConfirm={saveEdit}
          onCancel={() => setEditingComment(null)}
          loading={loading}
        />
      )}

      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Comment"
        message="Delete this comment? This can't be undone."
        confirmText="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
        loading={deleteLoading}
        danger
      />
    </div>
  );
}
