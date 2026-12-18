import { useEffect, useState } from "react";
import { Pencil, Trash2, Plus, Layers, Search, ArrowUpDown } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../services/api";
import ConfirmModal from "./ConfirmModal";
import useLoading from "../hooks/useLoading";
import PageSectionLoader from "./PageSectionLoader";

/** Fixed channel language options — one language per channel. */
const CHANNEL_LANGUAGES = ["Tamil", "Hindi"];

function PublishCheckbox({ checked, onChange, id, hint, label = "Publish" }) {
  return (
    <label htmlFor={id} className="flex items-start gap-2.5 cursor-pointer select-none mt-4">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-500 focus:ring-primary-500/40"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-gray-900 dark:text-gray-100">{label}</span>
        {hint && (
          <span className="block text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}

function LanguageSelect({ id, value, onChange, className = "" }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
        Channel language
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="buffer-input text-sm"
      >
        <option value="" disabled>
          Select language
        </option>
        {CHANNEL_LANGUAGES.map((lang) => (
          <option key={lang} value={lang}>
            {lang}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Same label format as AI Chat Select Prompt: Channel - Type (model) */
function promptOptionLabel(p) {
  const channel = p.channelId?.name || "Unknown";
  const type = p.promptTypeId?.name || "Unknown";
  const model = p.aiModel ? ` (${p.aiModel})` : "";
  return `${channel} - ${type}${model}`;
}

function DefaultPromptSelect({ id, value, onChange, prompts, disabled = false, hint }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
        Default prompt
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="buffer-input text-sm disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <option value="">No default prompt</option>
        {prompts.map((p) => (
          <option key={p._id} value={p._id}>
            {promptOptionLabel(p)}
          </option>
        ))}
      </select>
      {hint && (
        <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{hint}</p>
      )}
    </div>
  );
}

function promptsForChannel(prompts, channelId) {
  if (!channelId) return [];
  return prompts.filter((p) => {
    const id = p.channelId?._id || p.channelId;
    return id && String(id) === String(channelId);
  });
}

function defaultPromptLabel(channel, prompts) {
  const rawId = channel?.defaultPromptId?._id || channel?.defaultPromptId;
  if (!rawId) return null;
  const prompt = prompts.find((p) => String(p._id) === String(rawId));
  return prompt ? promptOptionLabel(prompt) : null;
}

export default function ChannelManager() {
  const [channels, setChannels] = useState([]);
  const [prompts, setPrompts] = useState([]);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("Tamil");
  const [publish, setPublish] = useState(false);
  const [editName, setEditName] = useState("");
  const [editLanguage, setEditLanguage] = useState("Tamil");
  const [editPublish, setEditPublish] = useState(false);
  const [editDefaultPromptId, setEditDefaultPromptId] = useState("");
  const [overwritePublishId, setOverwritePublishId] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [editingChannel, setEditingChannel] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [channelToDelete, setChannelToDelete] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });

  const { startLoading, stopLoading, isLoading } = useLoading();

  const loadChannels = async () => {
    try {
      startLoading("page");
      const [channelsRes, promptsRes] = await Promise.all([
        api.get("/channels"),
        api.get("/prompts"),
      ]);
      setChannels(channelsRes.data);
      setPrompts(promptsRes.data || []);
    } catch {
      toast.error("Failed to load channels");
    } finally {
      stopLoading("page");
    }
  };

  useEffect(() => { loadChannels(); }, []);

  const resetAddForm = () => {
    setShowAddModal(false);
    setName("");
    setLanguage("Tamil");
    setPublish(false);
  };

  const createChannel = async () => {
    if (!name.trim()) return toast.error("Channel name required");
    if (!language) return toast.error("Channel language required");
    if (channels.some(c => c.name.toLowerCase() === name.trim().toLowerCase()))
      return toast.error("Channel name already exists");
    try {
      setLoading(true);
      const res = await api.post("/channels", { name, language, publish });
      setChannels(prev => [res.data, ...prev]);
      resetAddForm();
      toast.success("Channel created");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create channel");
    } finally {
      setLoading(false);
    }
  };

  const openEdit = (c) => {
    setEditingChannel(c);
    setEditName(c.name);
    setEditLanguage(CHANNEL_LANGUAGES.includes(c.language) ? c.language : "Tamil");
    setEditPublish(!!c.publish);
    const savedId = c.defaultPromptId?._id || c.defaultPromptId || "";
    const channelPromptIds = new Set(
      promptsForChannel(prompts, c._id).map((p) => String(p._id))
    );
    const validId = savedId && channelPromptIds.has(String(savedId)) ? String(savedId) : "";
    setEditDefaultPromptId(validId);
    setOverwritePublishId(false);
  };

  const saveEdit = async () => {
    if (!editName.trim()) return toast.error("Channel name required");
    if (!editLanguage) return toast.error("Channel language required");
    try {
      setLoading(true);
      const payload = {
        name: editName,
        language: editLanguage,
        publish: editPublish,
        defaultPromptId: editDefaultPromptId || null,
      };
      if (editPublish && overwritePublishId && editingChannel?.publishChannelId) {
        payload.overwritePublishId = true;
      }
      const res = await api.put(`/channels/${editingChannel._id}`, payload);
      setChannels(prev => prev.map(c => c._id === editingChannel._id ? res.data : c));
      toast.success(
        payload.overwritePublishId
          ? `Channel updated · new ID ${res.data.publishChannelId}`
          : "Channel updated"
      );
      setEditingChannel(null);
      setOverwritePublishId(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update");
    } finally {
      setLoading(false);
    }
  };

  const editChannelPrompts = promptsForChannel(prompts, editingChannel?._id);

  const confirmDelete = async () => {
    try {
      setDeleteLoading(true);
      await api.delete(`/channels/${channelToDelete._id}`);
      setChannels(prev => prev.filter(c => c._id !== channelToDelete._id));
      toast.success("Channel deleted");
      setDeleteModalOpen(false);
    } catch {
      toast.error("Failed to delete");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc"
    }));
  };

  const filteredChannels = channels
    .filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => {
      if (!sortConfig.key) return 0;
      if (sortConfig.key === "createdAt") {
        const d = new Date(a.createdAt) - new Date(b.createdAt);
        return sortConfig.direction === "asc" ? d : -d;
      }
      if (sortConfig.key === "publish") {
        const av = a.publish ? 1 : 0;
        const bv = b.publish ? 1 : 0;
        return sortConfig.direction === "asc" ? av - bv : bv - av;
      }
      if (sortConfig.key === "defaultPrompt") {
        const aLabel = defaultPromptLabel(a, prompts) || "";
        const bLabel = defaultPromptLabel(b, prompts) || "";
        const cmp = aLabel.localeCompare(bLabel);
        return sortConfig.direction === "asc" ? cmp : -cmp;
      }
      const cmp = (a[sortConfig.key] || "").localeCompare(b[sortConfig.key] || "");
      return sortConfig.direction === "asc" ? cmp : -cmp;
    });

  const editPublishHint = editingChannel?.publishChannelId
    ? `${editingChannel.publishChannelId} (already assigned).`
    : "Enabling Publish assigns a name-based ID once on save (e.g. TechDaily-1001).";

  return (
    <div className="flex flex-col h-full">
      <PageSectionLoader show={isLoading("page")} />

      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search channels..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="buffer-input pl-9 py-2 text-sm"
          />
        </div>
        <button onClick={() => setShowAddModal(true)} className="buffer-button-primary flex items-center gap-1.5 text-sm py-2">
          <Plus size={16} /> Add Channel
        </button>
      </div>

      {/* Table */}
      <div className="buffer-card flex-1 overflow-hidden flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white dark:bg-gray-800 z-10">
              <tr className="border-b border-gray-100 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider">
                <th className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300" onClick={() => handleSort("name")}>
                  <span className="inline-flex items-center gap-1">Name <ArrowUpDown size={12} /></span>
                </th>
                <th className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300" onClick={() => handleSort("language")}>
                  <span className="inline-flex items-center gap-1">Language <ArrowUpDown size={12} /></span>
                </th>
                <th className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300" onClick={() => handleSort("defaultPrompt")}>
                  <span className="inline-flex items-center gap-1">Default prompt <ArrowUpDown size={12} /></span>
                </th>
                <th className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300" onClick={() => handleSort("publish")}>
                  <span className="inline-flex items-center gap-1">Publish <ArrowUpDown size={12} /></span>
                </th>
                <th className="px-4 py-3 text-left font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-300" onClick={() => handleSort("createdAt")}>
                  <span className="inline-flex items-center gap-1">Created <ArrowUpDown size={12} /></span>
                </th>
                <th className="px-4 py-3 text-right font-medium w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredChannels.map((c) => (
                <tr key={c._id} className="border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 group">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                        <Layers size={14} className="text-blue-600 dark:text-blue-400" />
                      </div>
                      <span className="font-medium text-gray-900 dark:text-gray-100">{c.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {c.language ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary-50 dark:bg-primary-950/25 text-primary-700 dark:text-primary-400 border border-primary-200/70 dark:border-primary-800/50">
                        {c.language}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 max-w-[220px]">
                    {(() => {
                      const label = defaultPromptLabel(c, prompts);
                      return label ? (
                        <span className="text-xs text-gray-700 dark:text-gray-300 truncate block" title={label}>
                          {label}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3">
                    {c.publish ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/25 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/50">
                          On
                        </span>
                        {c.publishChannelId != null && c.publishChannelId !== "" && (
                          <span className="text-[11px] font-mono tabular-nums text-gray-500 dark:text-gray-400">
                            {c.publishChannelId}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                    {new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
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
                        onClick={() => { setChannelToDelete(c); setDeleteModalOpen(true); }}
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
          {filteredChannels.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-500">
              <Layers size={32} className="mb-2" />
              <p className="text-sm font-medium">No channels found</p>
            </div>
          )}
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-sm shadow-xl">
            <div className="p-5 border-b border-gray-100 dark:border-gray-700">
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">New Channel</h3>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Channel name</label>
                <input
                  placeholder="e.g. Instagram, YouTube..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createChannel()}
                  maxLength={30}
                  className="buffer-input text-sm"
                  autoFocus
                />
              </div>
              <LanguageSelect
                id="add-channel-language"
                value={language}
                onChange={setLanguage}
              />
              <DefaultPromptSelect
                id="add-channel-default-prompt"
                value=""
                onChange={() => {}}
                prompts={[]}
                disabled
                hint="Create the channel and add prompts first, then set a default when editing."
              />
              <PublishCheckbox
                id="add-channel-publish"
                checked={publish}
                onChange={setPublish}
                hint="Assigns a publish channel ID once when you create this channel."
              />
            </div>
            <div className="px-5 pb-5 flex justify-end gap-2">
              <button onClick={resetAddForm} className="buffer-button-secondary text-sm py-2">
                Cancel
              </button>
              <button onClick={createChannel} disabled={loading} className="buffer-button-primary text-sm py-2 flex items-center gap-1.5">
                {loading ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Plus size={14} />}
                {loading ? "Creating..." : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingChannel && (
        <ConfirmModal
          isOpen={true}
          title="Edit Channel"
          message={
            <div className="mt-2 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Channel name
                </label>
                <input
                  className="buffer-input text-sm"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                  placeholder="Channel name"
                  autoFocus
                />
              </div>
              <LanguageSelect
                id="edit-channel-language"
                value={editLanguage}
                onChange={setEditLanguage}
              />
              <DefaultPromptSelect
                id="edit-channel-default-prompt"
                value={editDefaultPromptId}
                onChange={setEditDefaultPromptId}
                prompts={editChannelPrompts}
                disabled={editChannelPrompts.length === 0}
                hint={
                  editChannelPrompts.length === 0
                    ? "No prompts for this channel yet. Add prompts under Prompts, then return here."
                    : "Only prompts for this channel. Labels match AI Chat (channel — type)."
                }
              />
              <PublishCheckbox
                id="edit-channel-publish"
                checked={editPublish}
                onChange={(v) => {
                  setEditPublish(v);
                  if (!v) setOverwritePublishId(false);
                }}
                hint={editPublishHint}
              />
              {editPublish && editingChannel?.publishChannelId ? (
                <PublishCheckbox
                  id="edit-channel-overwrite-publish-id"
                  label="Overwrite publish ID"
                  checked={overwritePublishId}
                  onChange={setOverwritePublishId}
                  hint={`Replace “${editingChannel.publishChannelId}” with a new name-based ID from “${editName.trim() || editingChannel.name}”.`}
                />
              ) : null}
            </div>
          }
          confirmText="Save"
          onConfirm={saveEdit}
          onCancel={() => {
            setEditingChannel(null);
            setOverwritePublishId(false);
          }}
          loading={loading}
        />
      )}

      {/* Delete Modal */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Channel"
        message={`Delete "${channelToDelete?.name}"? All associated prompts will be removed. This can't be undone.`}
        confirmText="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
        loading={deleteLoading}
        danger
      />
    </div>
  );
}
