import Link from 'next/link';
import { StoreSettingsPageClient } from './StoreSettingsPageClient';
import { getStoreSettings } from '../actions';
import { PlatformPage, Panel } from '../../components/PlatformPage';
import { getAgency } from '@/features/storefront/lib/agency';

export default async function StoreSettingsPage() {
  const [response, agency] = await Promise.all([getStoreSettings(), getAgency()]);

  return (
    <PlatformPage title="Logo" subtitle="The mark beside your agency name on the public site and in the staff menu">
      <Panel title="Logo">
        <StoreSettingsPageClient
          agencyName={agency.name || 'Your agency'}
          initialData={response.success ? response.data : null}
          initialError={response.success ? null : (response.error ?? null)}
        />
      </Panel>
      <p className="text-sm text-muted-foreground">
        Agency name, address, phone, email and the planning fee are on{' '}
        <Link href="/dashboard/platform/settings" className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">Settings</Link>.
      </p>
    </PlatformPage>
  );
}
