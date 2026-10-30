import { apiFetch } from '@/lib/api';
import { HostingProduct } from '@/types/order';
import { PricingSection } from '@/components/home/PricingSection';

export default async function HomePage() {
  let products: HostingProduct[] = [];
  try {
    products = await apiFetch<HostingProduct[]>('/catalog/products');
  } catch {
    // Graceful fallback defaults if API container is starting up
    products = [
      {
        id: 'web',
        name: 'Web Hosting',
        tagline: 'Perfect for personal sites and small businesses.',
        type: 'SHARED',
        priceMonthlyLkr: 458,
        priceRenewalUsd: 2.99,
        cpu: '2x CPU Performance',
        storage: '50 GB SSD Cloud storage',
        domainsAllowed: 5,
        trial: true,
        features: [
          'Fully optimised for WordPress',
          '2x CPU Performance',
          '50 GB SSD Cloud storage',
          'Unlimited hosted domains',
          'Unlimited websites',
          'Secured by SSL',
          '5 mailboxes per domain free for 1 year',
        ],
      },
    ];
  }

  return (
    <main className="min-h-screen bg-[#0a0a0a]">
      <PricingSection products={products} />
    </main>
  );
}