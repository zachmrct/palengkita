import { LegalPage } from '@/components/LegalPage';
import { PRIVACY } from '@/data/legal';

export default function PrivacyScreen() {
  return <LegalPage document={PRIVACY} />;
}
