import AdminLayout from "../../layout/AdminLayout";
import ChannelManagementTabs from "../../components/ChannelManagementTabs";
import { Layers } from "lucide-react";

export default function Channels() {
  return (
    <AdminLayout
      title="Channels"
      titleInfo="Manage channels and channel comments"
      icon={Layers}
    >
      <ChannelManagementTabs />
    </AdminLayout>
  );
}
