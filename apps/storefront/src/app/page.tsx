import { FilterSidebar } from "@/components/FilterSidebar";
import { GatewayStatus } from "@/components/GatewayStatus";
import { HeroSlider } from "@/components/HeroSlider";
import { ProductBrowser } from "@/components/ProductBrowser";
import { RecommendationHome } from "@/components/Recommendations";
import styles from "./shop.module.css";

export default function Home() {
  return (
    <main>
      <div className={styles.page}>
        <HeroSlider />
        <div className={styles.shop}>
          <FilterSidebar />
          <ProductBrowser />
        </div>
      </div>
      <RecommendationHome />
      <div className={styles.page}>
        <GatewayStatus />
      </div>
    </main>
  );
}
