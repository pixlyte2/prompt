import ContentLayout from "../../layout/ContentLayout";
import ChannelManagementTabs from "../../components/ChannelManagementTabs";
import { Layers } from "lucide-react";

export default function Channels() {
  return (
    <ContentLayout
      title="Channels"
      titleInfo="Manage channels and channel comments"
      icon={Layers}
    >
      <ChannelManagementTabs />
    </ContentLayout>
  );
}
