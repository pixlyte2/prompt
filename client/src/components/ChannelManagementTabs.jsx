import { useState } from "react";
import { Layers, MessageSquareText, Tag } from "lucide-react";
import ChannelManager from "./ChannelManager";
import ChannelCommentManager from "./ChannelCommentManager";
import ChannelTaggedProductManager from "./ChannelTaggedProductManager";

export default function ChannelManagementTabs() {
  const [activeTab, setActiveTab] = useState("channels");

  const tabs = [
    { key: "channels", label: "Channels", icon: Layers },
    { key: "comments", label: "Comments", icon: MessageSquareText },
    { key: "tagged-products", label: "Tagged Products", icon: Tag },
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-700 mb-4 overflow-x-auto scrollbar-hide -mx-1 px-1">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors flex-shrink-0 whitespace-nowrap ${
              activeTab === key
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0">
        {activeTab === "channels" && <ChannelManager />}
        {activeTab === "comments" && <ChannelCommentManager />}
        {activeTab === "tagged-products" && <ChannelTaggedProductManager />}
      </div>
    </div>
  );
}
