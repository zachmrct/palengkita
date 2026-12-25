import { LegalPage } from '@/components/LegalPage';
import { TERMS } from '@/data/legal';

export default function TermsScreen() {
  return <LegalPage document={TERMS} />;
}
