export function SystemPicture() {
  return (
    <svg viewBox="0 0 960 640" width="100%" role="img" aria-label="Every room in BAZAAR and the wires between them">
      <title>Every room in BAZAAR</title>
      <rect width="960" height="640" rx="16" fill="#fffaf3" />
      <Layer y={16} label="Websites · TypeScript, Next.js 16" />
      <Box x={24} y={44} w={210} h={70} tone="ts" name="Shop" detail="pages, cart, cookie · :3000" />
      <Box x={250} y={44} w={210} h={70} tone="ts" name="Seller Center" detail="store desk · :3002" />
      <Box x={476} y={44} w={210} h={70} tone="ts" name="Admin Portal" detail="staff desk · :3003" />
      <Box x={702} y={44} w={234} h={70} tone="ts" name="Browser socket" detail="straight to notification · :8086" />
      <Arrow x={355} y={122} label="HTTP" />
      <Layer y={156} label="Counter · Java 25" />
      <Box x={250} y={184} w={460} h={64} tone="java" name="API Gateway" detail="routes, token signature, 120 reads / 30 writes · :8080" />
      <Arrow x={470} y={256} label="HTTP" />
      <Layer y={286} label="Business rooms · Java 25, Spring Boot. Each has its own PostgreSQL database." />
      <Box x={24} y={314} w={176} h={78} tone="java" name="Identity" detail="store profile · :8081" />
      <Box x={212} y={314} w={176} h={78} tone="java" name="Catalog" detail="products · :8082" />
      <Box x={400} y={314} w={176} h={78} tone="java" name="Inventory" detail="stock, quota · :8083" />
      <Box x={588} y={314} w={176} h={78} tone="java" name="Order" detail="checkout, ledger · :8084" />
      <Box x={776} y={314} w={160} h={78} tone="java" name="Payment" detail="simulated · :8085" />
      <text x={480} y={416} textAnchor="middle" fill="#9a3412" fontSize="12">Order asks catalog for the price over HTTP, then Kafka carries the hold and the receipt.</text>
      <Layer y={432} label="Readers · they fold events, they do not open the rooms above" />
      <Box x={24} y={460} w={300} h={70} tone="ts" name="Notification" detail="NestJS, notices and chat · :8086" />
      <Box x={336} y={460} w={300} h={70} tone="py" name="Recommendation" detail="Python, FastAPI · :8087" />
      <Box x={648} y={460} w={288} h={70} tone="cs" name="Analytics" detail="C#, ASP.NET, SQL Server · :8089" />
      <Layer y={546} label="Shared furniture" />
      <Chip x={24} y={574} name="PostgreSQL 17" detail=":5432" />
      <Chip x={214} y={574} name="Kafka 4.1" detail=":9092" />
      <Chip x={404} y={574} name="Redis" detail=":6379" />
      <Chip x={594} y={574} name="Keycloak" detail=":8088" />
      <Chip x={784} y={574} name="Grafana" detail=":3001" />
    </svg>
  );
}

export function ConceptPicture() {
  return (
    <svg viewBox="0 0 960 620" width="100%" role="img" aria-label="Fourteen technical ideas and what this computer actually has">
      <title>Fourteen ideas</title>
      <rect width="960" height="620" rx="16" fill="#fffaf3" />
      <Column x={16} title="Here" tone="#1f6b45" />
      <Idea x={16} y={48} w={300} tone="#1f6b45" name="Real-time order updates" detail="WebSocket on the order page and the inbox" />
      <Idea x={16} y={132} w={300} tone="#1f6b45" name="API rate limiting" detail="Gateway + Redis, fails open" />
      <Column x={332} title="Here, smaller shape" tone="#9a3412" />
      <Idea x={332} y={48} w={300} tone="#9a3412" name="Sales analytics" detail="Read model from events" />
      <Idea x={332} y={118} w={300} tone="#9a3412" name="Inventory reservation" detail="Saga, not one distributed commit" />
      <Idea x={332} y={188} w={300} tone="#9a3412" name="Audit logs" detail="Staff decisions and the ledger" />
      <Idea x={332} y={258} w={300} tone="#9a3412" name="Product search" detail="PostgreSQL fields, no search engine" />
      <Idea x={332} y={328} w={300} tone="#9a3412" name="Dashboard caching" detail="Redis caches catalog pages only" />
      <Idea x={332} y={398} w={300} tone="#9a3412" name="Vendor isolation" detail="seller id in a shared database" />
      <Idea x={332} y={468} w={300} tone="#9a3412" name="Performance monitoring" detail="Trace id, Prometheus, no trace store" />
      <Column x={648} title="Not built" tone="#9f1239" />
      <Idea x={648} y={48} w={296} tone="#9f1239" name="Live inventory on the page" detail="Kafka has the event, the page does not" />
      <Idea x={648} y={132} w={296} tone="#9f1239" name="Low-stock ping" detail="A count when the seller asks" />
      <Idea x={648} y={216} w={296} tone="#9f1239" name="Bulk product import" detail="One product saved at a time" />
      <Idea x={648} y={300} w={296} tone="#9f1239" name="Bank payout" detail="Saga checks out, it does not pay a bank" />
      <Idea x={648} y={384} w={296} tone="#9f1239" name="Scheduled reports" detail="Timers repair checkout, they send no report" />
    </svg>
  );
}

export function DetailPictures() {
  return (
    <svg viewBox="0 0 960 520" width="100%" role="img" aria-label="Order notice, reservation, and search, each with every step">
      <title>Three paths in detail</title>
      <rect width="960" height="520" rx="16" fill="#fffaf3" />
      <text x={24} y={32} fill="#1c1915" fontSize="15" fontWeight="650">Order notice</text>
      <Step x={24} y={44} name="Order row" detail="plus outbox" />
      <Step x={200} y={44} name="Kafka" detail="order.events" />
      <Step x={376} y={44} name="Notification" detail="stored notice" />
      <Step x={552} y={44} name="Socket" detail=":8086" />
      <Step x={728} y={44} name="Order page" detail="no reload" />
      <text x={24} y={168} fill="#1c1915" fontSize="15" fontWeight="650">Reservation</text>
      <Step x={24} y={180} name="Catalog price" detail="HTTP" />
      <Step x={176} y={180} name="Campaign" detail="HTTP, if any" />
      <Step x={328} y={180} name="Order saved" detail="before payment" />
      <Step x={480} y={180} name="Hold command" detail="Kafka" />
      <Step x={632} y={180} name="Stock held" detail="idempotent" />
      <Step x={784} y={180} name="Receipt" detail="simulated" />
      <Step x={24} y={268} name="Commit hold" detail="payment succeeded" />
      <Step x={200} y={268} name="Or release" detail="and reverse the receipt" />
      <text x={380} y={306} fill="#4e463d" fontSize="12">Two databases are never committed as one.</text>
      <text x={24} y={348} fill="#1c1915" fontSize="15" fontWeight="650">Search</text>
      <Step x={24} y={360} name="Shop" detail="the words" />
      <Step x={200} y={360} name="Gateway" detail="forwards the read" />
      <Step x={376} y={360} name="PostgreSQL" detail="name, brand, attributes" />
      <Step x={552} y={360} name="Redis" detail="public page only" />
      <Step x={728} y={360} name="No Elasticsearch" detail="that engine is absent" tone="missing" />
    </svg>
  );
}

function Layer({ y, label }: { y: number; label: string }) {
  return <text x={24} y={y + 14} fill="#4e463d" fontSize="12" fontWeight="650" letterSpacing="0.04em">{label.toUpperCase()}</text>;
}

function Box({ x, y, w, h, name, detail, tone }: { x: number; y: number; w: number; h: number; name: string; detail: string; tone: "ts" | "java" | "py" | "cs" }) {
  const bar = tone === "ts" ? "#9a3412" : tone === "java" ? "#1c1915" : tone === "py" ? "#1f6b45" : "#9f1239";
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="10" fill="#ffffff" stroke="#e4d8c8" />
      <rect x={x} y={y} width={w} height="5" rx="2" fill={bar} />
      <text x={x + 12} y={y + 32} fill="#1c1915" fontSize="15" fontWeight="650">{name}</text>
      <text x={x + 12} y={y + 52} fill="#4e463d" fontSize="12">{detail}</text>
    </g>
  );
}

function Chip({ x, y, name, detail }: { x: number; y: number; name: string; detail: string }) {
  return (
    <g>
      <rect x={x} y={y} width="156" height="46" rx="10" fill="#1c1915" />
      <text x={x + 12} y={y + 20} fill="#f6f1ea" fontSize="13" fontWeight="650">{name}</text>
      <text x={x + 12} y={y + 36} fill="#e7b8a2" fontSize="11">{detail}</text>
    </g>
  );
}

function Arrow({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 22} stroke="#9a3412" strokeWidth="1.5" />
      <text x={x + 8} y={y + 16} fill="#9a3412" fontSize="11">{label}</text>
    </g>
  );
}

function Column({ x, title, tone }: { x: number; title: string; tone: string }) {
  return <text x={x} y={28} fill={tone} fontSize="13" fontWeight="650">{title.toUpperCase()}</text>;
}

function Idea({ x, y, w, name, detail, tone }: { x: number; y: number; w: number; name: string; detail: string; tone: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height="62" rx="10" fill="#ffffff" stroke="#e4d8c8" />
      <rect x={x} y={y} width="5" height="62" rx="2" fill={tone} />
      <text x={x + 16} y={y + 26} fill="#1c1915" fontSize="14" fontWeight="650">{name}</text>
      <text x={x + 16} y={y + 46} fill="#4e463d" fontSize="12">{detail}</text>
    </g>
  );
}

export function BooksPicture() {
  return (
    <svg viewBox="0 0 960 700" width="100%" role="img" aria-label="One PostgreSQL server, eight databases, and how rows point at each other">
      <title>Databases and how rows relate</title>
      <rect width="960" height="700" rx="16" fill="#fffaf3" />
      <text x={24} y={32} fill="#4e463d" fontSize="12" fontWeight="650">ONE POSTGRESQL 17 SERVER · PORT 5432 · A DATABASE PER OWNER</text>
      <Book x={20} y={48} name="identity_db" lines={["user_profile, roles", "seller_profile", "store_profile", "seller_audit, user_audit"]} />
      <Book x={252} y={48} name="catalog_db" lines={["category → product", "product_image", "product_moderation", "outbox"]} />
      <Book x={484} y={48} name="inventory_db" lines={["inventory_item", "stock_reservation", "flash campaign, hold", "outbox"]} />
      <Book x={716} y={48} name="order_db" lines={["order, items, cart", "coupon, offers", "shipment, after_sale", "ledger, settlement"]} />
      <Book x={20} y={180} name="payment_db" lines={["payment → attempt", "payment_webhook", "outbox", "order id is a copy"]} />
      <Book x={252} y={180} name="notification_db" lines={["notification", "conversation", "chat_message, image", "order id is a copy"]} />
      <Book x={484} y={180} name="recommendation_db" lines={["recommendation_event", "one row per event", "no product table", "Kafka only"]} tone="#1f6b45" />
      <Book x={716} y={180} name="keycloak_db" lines={["sign-in accounts", "not shop tables", "console :8088", "its own schema"]} tone="#9a3412" />
      <rect x={20} y={316} width={920} height={40} rx="10" fill="#1c1915" />
      <text x={480} y={341} textAnchor="middle" fill="#f6f1ea" fontSize="13">A foreign key never leaves its database. seller_id, product_id, and order_id in another book are copies.</text>
      <text x={24} y={388} fill="#4e463d" fontSize="12" fontWeight="650">HOW A ROW POINTS AT ANOTHER ROW</text>
      <Book x={20} y={404} name="Inside catalog_db" lines={["category → product", "product → image", "product → moderation", "real foreign keys"]} tone="#1f6b45" />
      <Book x={252} y={404} name="Inside order_db" lines={["order → items", "order → shipment", "order → ledger", "real foreign keys"]} tone="#1f6b45" />
      <Book x={484} y={404} name="Across services" lines={["same product id", "catalog, stock, order", "no shared join", "HTTP or Kafka"]} tone="#9a3412" />
      <Book x={716} y={404} name="Readers" lines={["copy the event", "recommendation_db", "analytics_db facts", "never open order_db"]} tone="#9f1239" />
      <text x={24} y={560} fill="#1c1915" fontSize="14" fontWeight="650">SQL Server is a second engine, and only for analytics.</text>
      <text x={24} y={584} fill="#4e463d" fontSize="13">Database analytics_db holds fact_order, fact_order_item, fact_payment, fact_seller_amount, dim_product.</text>
      <text x={24} y={606} fill="#4e463d" fontSize="13">It starts with the Compose profile analytics. A normal docker compose up does not start it.</text>
      <text x={24} y={636} fill="#4e463d" fontSize="13">Gateway and the three websites store nothing. Flyway owns the Java schemas. Chat tables are created by notification.</text>
      <text x={24} y={668} fill="#4e463d" fontSize="13">Each Java, Nest, and Python service has its own database user. Another service does not log in there.</text>
    </svg>
  );
}

export function RedisPicture() {
  return (
    <svg viewBox="0 0 960 560" width="100%" role="img" aria-label="Three uses of Redis, and the reads that skip it">
      <title>How Redis is used</title>
      <rect width="960" height="560" rx="16" fill="#fffaf3" />
      <text x={24} y={32} fill="#4e463d" fontSize="12" fontWeight="650">REDIS 8 · PORT 6379 · 64 MB · NO DISK · NOT THE RECORD</text>
      <Use x={20} y={52} tone="#1f6b45" kicker="Cache, a narrow one" name="Catalog pages" lines={["Public product, 60 seconds", "Default first list only", "Key bazaar:catalog:v1", "Search is not cached", "Filters and later pages", "Seller list is not cached", "A product event drops it", "Checkout skips it"]} />
      <Use x={332} y={52} tone="#9a3412" kicker="Counter, not a cache" name="Gateway limits" lines={["Key bazaar:rl:v1", "Per route group", "120 reads a minute", "30 writes a minute", "Window is 60 seconds", "Wait at most 300 ms", "If Redis is slow, allow", "Restart forgets counts"]} />
      <Use x={644} y={52} tone="#1c1915" kicker="Fan-out, not a cache" name="Socket rooms" lines={["Socket.IO adapter", "Share rooms if two", "notification processes", "Notices stay in Postgres", "Messages stay in Postgres", "Redis down: local rooms", "One instance is enough", "here on this computer"]} />
      <rect x={20} y={470} width={920} height={68} rx="10" fill="#1c1915" />
      <text x={40} y={498} fill="#f6f1ea" fontSize="14">Readiness does not check Redis. PostgreSQL remains the catalog, the orders, and the chat.</text>
      <text x={40} y={520} fill="#e7b8a2" fontSize="13">The websites send cache: no-store. Seller and admin numbers are read live.</text>
    </svg>
  );
}

export function DeployPicture() {
  return (
    <svg viewBox="0 0 960 640" width="100%" role="img" aria-label="Docker Compose is running. Kubernetes is a chart, not the live shop.">
      <title>Where this shop runs</title>
      <rect width="960" height="640" rx="16" fill="#fffaf3" />
      <text x={24} y={32} fill="#1f6b45" fontSize="12" fontWeight="650">RUNNING ON THIS COMPUTER</text>
      <Stage x={20} y={48} tone="#1f6b45" name="Docker Compose" detail="The shop open in the browser. Local tags bazaar-*." extra="Ports 3000, 3002, 3003, and 8080 through 8089." />
      <text x={24} y={176} fill="#9a3412" fontSize="12" fontWeight="650">BUILT, NOT THIS SHOP</text>
      <Stage x={20} y={192} tone="#9a3412" name="Docker images and GHCR" detail="Twelve images. A GHCR tag is a sha or vX.Y.Z." extra="Deploy refuses latest. This laptop uses local tags." />
      <Stage x={20} y={300} tone="#9a3412" name="kind and Helm" detail="Eight apps, one replica each. The Helm chart only." extra="No Postgres, Kafka, Redis, or Keycloak in it." />
      <text x={24} y={412} fill="#9f1239" fontSize="12" fontWeight="650">NOT CREATED</text>
      <Stage x={20} y={428} tone="#9f1239" name="A remote Kubernetes cluster" detail="No cloud account, load balancer, or DNS name." extra="Apply is manual, and needs a staging kubeconfig." />
      <rect x={500} y={48} width={440} height={560} rx="12" fill="#ffffff" stroke="#e4d8c8" />
      <text x={520} y={80} fill="#1c1915" fontSize="15" fontWeight="650">Still required for other people</text>
      <Gap y={108} name="Managed stores" detail="Addresses live in a cluster Secret, not in git." />
      <Gap y={176} name="The missing workloads" detail="Seller, admin, recommendation, analytics, SQL Server." />
      <Gap y={244} name="A public door" detail="Ingress and TLS are off. CORS is localhost:3000." />
      <Gap y={312} name="Real money and mail" detail="Payment is simulated. No payout, email, or carrier." />
      <Gap y={380} name="More than one copy" detail="10 connections a pod. Topics have 3 partitions." />
      <text x={520} y={470} fill="#4e463d" fontSize="13">Last recorded kind install: 8 Nov 2026. Storefront,</text>
      <text x={520} y={490} fill="#4e463d" fontSize="13">gateway, and notification came up. Five Java pods</text>
      <text x={520} y={510} fill="#4e463d" fontSize="13">exited because Postgres was not in the cluster.</text>
      <text x={520} y={540} fill="#4e463d" fontSize="13">That cluster was deleted. Do not run kind</text>
      <text x={520} y={560} fill="#4e463d" fontSize="13">beside this Compose stack.</text>
    </svg>
  );
}

function Book({ x, y, name, lines, tone = "#1c1915" }: { x: number; y: number; name: string; lines: string[]; tone?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={224} height={118} rx="10" fill="#ffffff" stroke="#e4d8c8" />
      <rect x={x} y={y} width={224} height="5" rx="2" fill={tone} />
      <text x={x + 12} y={y + 26} fill="#1c1915" fontSize="14" fontWeight="650">{name}</text>
      {lines.map((line, index) => (
        <text key={line} x={x + 12} y={y + 48 + index * 16} fill="#4e463d" fontSize="12">{line}</text>
      ))}
    </g>
  );
}

function Use({ x, y, tone, kicker, name, lines }: { x: number; y: number; tone: string; kicker: string; name: string; lines: string[] }) {
  return (
    <g>
      <rect x={x} y={y} width={296} height={400} rx="12" fill="#ffffff" stroke="#e4d8c8" />
      <rect x={x} y={y} width={296} height="6" rx="3" fill={tone} />
      <text x={x + 16} y={y + 32} fill={tone} fontSize="12" fontWeight="650">{kicker.toUpperCase()}</text>
      <text x={x + 16} y={y + 58} fill="#1c1915" fontSize="18" fontWeight="650">{name}</text>
      {lines.map((line, index) => (
        <text key={line} x={x + 16} y={y + 96 + index * 36} fill="#1c1915" fontSize="14">{line}</text>
      ))}
    </g>
  );
}

function Stage({ x, y, tone, name, detail, extra }: { x: number; y: number; tone: string; name: string; detail: string; extra: string }) {
  return (
    <g>
      <rect x={x} y={y} width={460} height={92} rx="10" fill="#ffffff" stroke="#e4d8c8" />
      <rect x={x} y={y} width="6" height={92} rx="3" fill={tone} />
      <text x={x + 20} y={y + 28} fill="#1c1915" fontSize="16" fontWeight="650">{name}</text>
      <text x={x + 20} y={y + 52} fill="#4e463d" fontSize="12">{detail}</text>
      <text x={x + 20} y={y + 72} fill="#4e463d" fontSize="12">{extra}</text>
    </g>
  );
}

function Gap({ y, name, detail }: { y: number; name: string; detail: string }) {
  return (
    <g>
      <text x={520} y={y} fill="#9f1239" fontSize="13" fontWeight="650">{name}</text>
      <text x={520} y={y + 22} fill="#4e463d" fontSize="13">{detail}</text>
    </g>
  );
}

function Step({ x, y, name, detail, tone }: { x: number; y: number; name: string; detail: string; tone?: "missing" }) {
  const fill = tone === "missing" ? "#fff5f7" : "#ffffff";
  const stroke = tone === "missing" ? "#9f1239" : "#c9b8a4";
  return (
    <g>
      <rect x={x} y={y} width="160" height="64" rx="10" fill={fill} stroke={stroke} />
      <text x={x + 12} y={y + 26} fill="#1c1915" fontSize="13" fontWeight="650">{name}</text>
      <text x={x + 12} y={y + 46} fill="#4e463d" fontSize="11">{detail}</text>
    </g>
  );
}
