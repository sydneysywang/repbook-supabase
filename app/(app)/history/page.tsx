import { HistoryList } from "@/components/history-list";
import { PageHeader } from "@/components/page-header";

// The weekly chart sits at the top of the list (HistoryList).
export default function HistoryPage() {
  return (
    <>
      <PageHeader title="History" description="Your past workouts, newest first." />
      <HistoryList />
    </>
  );
}
