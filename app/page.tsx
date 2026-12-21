import Hero from '@/components/sections/Hero';
import Marquee from '@/components/sections/Marquee';
import Overview from '@/components/sections/Overview';
import Services from '@/components/sections/Services';
import Explore from '@/components/sections/Explore';
import Clients from '@/components/sections/Clients';
import SiteRuntime from '@/components/SiteRuntime';

export default function Home() {
  return (
    <>
      <Hero />
      <Marquee />
      <Overview />
      <Services />
      <Explore />
      <Clients />
      <SiteRuntime />
    </>
  );
}
