import { useLocalSearchParams } from 'expo-router';
import AssetDetailScreen from '../asset/[id]';
export default function SummaryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AssetDetailScreen summaryId={String(id)} />;
}
