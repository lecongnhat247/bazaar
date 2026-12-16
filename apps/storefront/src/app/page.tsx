import { GatewayStatus } from "@/components/GatewayStatus";
import { HeroSlider } from "@/components/HeroSlider";
import { RecommendationHome } from "@/components/Recommendations";
import { ShopBrowse } from "@/components/ShopBrowse";
import styles from "./shop.module.css";

export default function Home() {
  return (
    <main>
      <div className={styles.page}>
        <HeroSlider />
        <ShopBrowse />
      </div>
      <RecommendationHome />
      <div className={styles.page}>
        <GatewayStatus />
      </div>
    </main>
  );
}
