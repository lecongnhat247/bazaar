import type { Metadata } from "next";
import Link from "next/link";
import { BooksPicture, ConceptPicture, DeployPicture, DetailPictures, RedisPicture, SystemPicture } from "./GuideArt";
import styles from "./guide.module.css";

export const metadata: Metadata = {
  title: "Guide · BAZAAR",
  description: "What this local marketplace can do, what it cannot do yet, and how the pieces connect.",
};

const CONTENTS = [
  ["doors", "Three doors"],
  ["accounts", "Sign in"],
  ["purchase", "A purchase"],
  ["ready", "Ready now"],
  ["admin", "Admin portal"],
  ["later", "Not yet"],
  ["drawing", "The drawing"],
  ["languages", "Languages"],
  ["wires", "Three wires"],
  ["books", "Databases"],
  ["redis", "Redis"],
  ["ideas", "Ideas versus this computer"],
  ["deploy", "Docker and Kubernetes"],
  ["technique", "How it stays honest"],
];

export default function GuidePage() {
  return (
    <article className={styles.guide}>
      <p className={styles.kicker}>Local guide</p>
      <h1>BAZAAR, from the front door to the back rooms</h1>
      <p className={styles.lede}>
        BAZAAR is a multi-vendor shop running on this computer. A customer browses, a seller keeps a desk, and an administrator approves the store. The pages below are real. The card charge, the bank payout, and the delivery van are not.
      </p>
      <nav className={styles.toc} aria-label="On this page">
        {CONTENTS.map(([id, label]) => (
          <a key={id} href={`#${id}`}>{label}</a>
        ))}
      </nav>

      <section id="doors">
        <h2>Three doors</h2>
        <p>The same marketplace has three websites. They share one sign-in cookie on this machine, so signing in on one replaces the session on the others.</p>
        <div className={styles.doors}>
          <a className={styles.door} href="http://localhost:3000">
            <span>3000</span>
            <strong>Shop</strong>
            <p>Browse, cart, checkout, orders, and messages.</p>
          </a>
          <a className={styles.door} href="http://localhost:3002">
            <span>3002</span>
            <strong>Seller Center</strong>
            <p>The store, stock, orders, ledger, and the inbox.</p>
          </a>
          <a className={styles.door} href="http://localhost:3003">
            <span>3003</span>
            <strong>Admin Portal</strong>
            <p>Approve stores, moderate products, and keep the ledger. Orders and payments are read there.</p>
          </a>
        </div>
      </section>

      <section id="accounts">
        <h2>Sign in</h2>
        <p>These are the only shop accounts. Registration is off. The passwords are local and meant to be read by anyone using this computer.</p>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Username</th>
                <th>Password</th>
                <th>Role</th>
                <th>Opens</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>customer</td>
                <td>customer_local</td>
                <td>Customer</td>
                <td>Shop</td>
              </tr>
              <tr>
                <td>seller</td>
                <td>seller_local</td>
                <td>Seller</td>
                <td>Shop and Seller Center</td>
              </tr>
              <tr>
                <td>admin</td>
                <td>admin_local</td>
                <td>Admin</td>
                <td>Admin Portal</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>Two more doors use their own passwords. They are not the shop accounts.</p>
        <ul>
          <li>Keycloak, the sign-in server, is <a href="http://localhost:8088">localhost:8088</a>. Console admin is <code>admin</code> / <code>admin_local</code>.</li>
          <li>Grafana, the charts, is <a href="http://localhost:3001">localhost:3001</a>. Dashboards open without a password. The admin password is <code>grafana_local</code>.</li>
        </ul>
      </section>

      <section id="purchase">
        <h2>A purchase, as a walk through the building</h2>
        <p>Picture a market with a front counter and several back rooms. You never walk into a back room. You talk to the counter, and the counter talks to the room that owns that fact.</p>
        <ol className={styles.steps}>
          <li>
            <strong>You stand at the shop window.</strong>
            <span>The browser opens the shop. Search, filters, and the cart stay close to you. The price in the cart is only a preview.</span>
          </li>
          <li>
            <strong>The counter checks the price.</strong>
            <span>At checkout the order room asks the catalog room for the real price. It does not trust the number on the screen.</span>
          </li>
          <li>
            <strong>The stock room holds the item.</strong>
            <span>Inventory reserves the quantity. If that fails, no order is left half-paid.</span>
          </li>
          <li>
            <strong>The cashier writes a receipt, not a bank charge.</strong>
            <span>Payment records a simulated method. No card network is called.</span>
          </li>
          <li>
            <strong>A note goes on the shared board.</strong>
            <span>Kafka carries “this order happened.” Notices, recommendations, and reports read the board. They do not open the order room’s books.</span>
          </li>
        </ol>
      </section>

      <section id="ready">
        <h2>Ready now</h2>
        <div className={styles.split}>
          <div>
            <h3>In the shop</h3>
            <ul>
              <li>Search by name, category, brand, and attributes.</li>
              <li>Filter, page, and open a product with its pictures.</li>
              <li>Cart, guest checkout, and signed-in checkout.</li>
              <li>Coupons priced on the server, and a flash sale with a quota.</li>
              <li>A wishlist kept in this browser.</li>
              <li>Orders, a hand-entered shipment, and a return or exchange record.</li>
              <li>Messages with the seller: text, one image, and Sent, Delivered, or Read.</li>
              <li>An assistant that answers from catalog fields, not from a language model.</li>
            </ul>
          </div>
          <div>
            <h3>On the desks</h3>
            <ul>
              <li>Seller: store profile, logo, products, stock, orders, and promotions.</li>
              <li>Seller: revenue, commission, and payout history from the ledger.</li>
              <li>Seller: shipping status typed by hand, and the customer inbox.</li>
              <li>Admin: Overview, Marketplace, Finance, and Platform. A seller or product status change needs a reason. Orders and payments stay read-only.</li>
              <li>Admin: coupons, commission, a mock settlement, and a refund adjustment. Completed ledger rows are not edited. The longer notes are in the Admin portal section.</li>
              <li>Recommendations built from catalog and order events.</li>
              <li>Charts in Grafana. Analytics reports when that extra profile is running.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="admin">
        <h2>Admin portal</h2>
        <p>
          The admin portal at <a href="http://localhost:3003">localhost:3003</a> is the third door. It is for the one ADMIN account. A customer or a seller who opens it sees a refusal. The shop and the seller desk are unchanged.
        </p>
        <h3>What the desk shows</h3>
        <ul>
          <li>Dashboard counts come from the live seller, product, order, payment, and profile lists. Confirmed revenue and the day chart come from analytics. If analytics is off, those two stay blank and the other counts still load. There is no previous-period percentage and no custom date range.</li>
          <li>Needs a decision links to stores waiting for approval, draft products, and the ledger. Draft is a catalog status, not a separate approval queue.</li>
          <li>Recent orders and the latest identity audit sit under the chart.</li>
        </ul>
        <h3>Marketplace</h3>
        <ul>
          <li>Sellers: filter by status, open the store, then approve, reject, suspend, or reopen. Each write needs a reason. The list itself has no text search.</li>
          <li>Products: search and status filter, then open a product to change status with a reason. No bulk action.</li>
          <li>Categories: create and rename a flat name and slug. There is no delete, image, order, or visibility flag.</li>
          <li>Users: profiles that have visited identity, not the Keycloak user directory and not customers only. Disable and reactivate need a reason. The portal cannot change its own account, and it cannot assign roles. Roles stay CUSTOMER, SELLER, and ADMIN in Keycloak.</li>
          <li>Orders: search and read the order, its items, and its status. The portal does not cancel or refund from this page.</li>
        </ul>
        <h3>Finance and platform</h3>
        <ul>
          <li>Transactions are the payment list. Search works. Export writes the current page as CSV. Simulate success, failure, and cancel are not on this portal.</li>
          <li>Ledger holds commission rates, mock settlement, reconciliation, and a refund adjustment. A finished ledger row is not edited.</li>
          <li>Coupons can be created and disabled. Campaigns are the latest 50 across sellers. Schedule and cancel follow the inventory rules.</li>
          <li>Audit pages seller decisions and account-status changes. It does not filter by person or date. Product moderation history stays on the product.</li>
          <li>There is no settings page, no notification center, no system-health page, and no extra admin roles.</li>
        </ul>
        <h3>How to do the usual jobs</h3>
        <ol>
          <li>Approve a store: Sellers, status Waiting, open the store, approve, and write a reason.</li>
          <li>Change a product: Products, filter Draft or search, open it, set the status, and write a reason.</li>
          <li>Suspend a seller: open the store and suspend with a reason. Reactivate the same way.</li>
          <li>Look at an order: search the order id from the top bar or the Orders page, then open the row. Payment status is on Transactions.</li>
          <li>Look at a payment: Transactions, open the row. A refund adjustment, when one is allowed, is on the ledger, not by editing the payment.</li>
          <li>Make a coupon: Coupons, fill the form, save. Disable it from the same list.</li>
          <li>Read the audit: Audit. Product reasons are on the product page, not in this log.</li>
        </ol>
        <h3>Screen sizes and limits</h3>
        <p>
          On a wide screen the sidebar stays and can collapse to icons. On a phone the sidebar is the Menu drawer, tables scroll inside their frame, and the page itself should not scroll sideways. The top search only covers orders, products, users, and transactions, because those lists accept a query. Seller search does not.
        </p>
        <p>
          Routes: <code>/</code>, <code>/analytics</code>, <code>/sellers</code>, <code>/products</code>, <code>/categories</code>, <code>/users</code>, <code>/orders</code>, <code>/payments</code>, <code>/finance</code>, <code>/coupons</code>, <code>/campaigns</code>, <code>/audit</code>. The browser calls the portal, and the portal calls the gateway with the admin cookie. Only ADMIN can write. Signing in here replaces the shop cookie on this computer.
        </p>
      </section>

      <section id="later">
        <h2>Not yet</h2>
        <ul className={styles.later}>
          <li>A real card charge, a bank payout, or a refund that leaves this computer.</li>
          <li>A carrier price, a tracking number from a shipper, or a map.</li>
          <li>Email. Notices stay in the shop and on the socket.</li>
          <li>A new account. The three users above are the whole list.</li>
          <li>A second sign-in factor. The password is the only factor.</li>
          <li>Review text. A product can show a rating and a count, not the words a customer wrote.</li>
          <li>A separate SKU per color or size. Variants are fields on the one product.</li>
          <li>A seller bell, a settings page, or a help center. Those screens were not built.</li>
        </ul>
      </section>

      <section id="drawing">
        <h2>The drawing</h2>
        <p>Read this from top to bottom. A person only touches the top row. Business calls drop through the Java counter. Facts that other rooms need are copied onto Kafka, and the readers at the bottom build their own books from those notes.</p>
        <div className={styles.art}><SystemPicture /></div>
      </section>

      <section id="languages">
        <h2>Which language, which room</h2>
        <p>Java holds the money, the stock, and the catalog. The websites and the chat are TypeScript. Recommendations are Python. Reports are C#. None of them open another room’s database.</p>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Room</th>
                <th>Language</th>
                <th>What it owns</th>
                <th>Port</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Shop, Seller Center, Admin Portal</td><td>TypeScript, Next.js 16, React 19</td><td>Pages and the sign-in cookie</td><td>3000, 3002, 3003</td></tr>
              <tr><td>API Gateway</td><td>Java 25, Spring Cloud Gateway</td><td>Routes and a request limit</td><td>8080</td></tr>
              <tr><td>Identity</td><td>Java 25, Spring Boot 4.1</td><td>Seller store profile</td><td>8081</td></tr>
              <tr><td>Catalog</td><td>Java 25, Spring Boot 4.1</td><td>Products, pictures, categories</td><td>8082</td></tr>
              <tr><td>Inventory</td><td>Java 25, Spring Boot 4.1</td><td>Stock and flash-sale quota</td><td>8083</td></tr>
              <tr><td>Order</td><td>Java 25, Spring Boot 4.1</td><td>Checkout, shipment, ledger</td><td>8084</td></tr>
              <tr><td>Payment</td><td>Java 25, Spring Boot 4.1</td><td>A simulated receipt</td><td>8085</td></tr>
              <tr><td>Notification</td><td>TypeScript, NestJS 11</td><td>Notices and customer–seller chat</td><td>8086</td></tr>
              <tr><td>Recommendation</td><td>Python 3.14, FastAPI</td><td>Ranked product lists</td><td>8087</td></tr>
              <tr><td>Analytics</td><td>C#, ASP.NET on .NET 10</td><td>Reports, only with the analytics profile</td><td>8089</td></tr>
            </tbody>
          </table>
        </div>
        <p>Inside Docker every Java, Nest, Python, and .NET process listens on port 8080. The numbers above are the doors on this computer. Analytics stores its reports in SQL Server, not in PostgreSQL. That database starts only with the analytics profile.</p>
      </section>

      <section id="wires">
        <h2>Three wires</h2>
        <div className={styles.wires}>
          <article>
            <h3>1. HTTP through the counter</h3>
            <p>The three websites call the gateway. The gateway forwards identity, catalog, inventory, order, payment, recommendations, and analytics. It checks the token’s signature. It does not apply the business rule.</p>
          </article>
          <article>
            <h3>2. HTTP between rooms</h3>
            <p>Order asks catalog for the checkout price, and inventory for a campaign quote. Catalog and inventory ask identity whether that seller is allowed to write. These calls skip the gateway. They still do not read the other database.</p>
          </article>
          <article>
            <h3>3. Kafka, after the order is saved</h3>
            <p>Order then puts <code>inventory.reservation-requested</code> and, once stock is held, <code>payment.requested</code> on the board. Commit, release, and refund follow the same way. A stuck step is sent again. A note that cannot be published is kept and marked dead.</p>
          </article>
        </div>
        <p>Chat is a fourth, narrower wire. The shop and Seller Center call notification directly, and the browser opens a socket on port 8086. Messages never enter the gateway.</p>
        <h3>What is written on the board</h3>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Topic</th>
                <th>Kind</th>
                <th>Who reads it</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>bazaar.catalog.events</td><td>Fact</td><td>Recommendation, analytics. Catalog also drops its Redis page.</td></tr>
              <tr><td>bazaar.inventory.events</td><td>Fact</td><td>The stock room’s own history.</td></tr>
              <tr><td>bazaar.order.events</td><td>Fact</td><td>Notification, recommendation, analytics.</td></tr>
              <tr><td>bazaar.payment.events</td><td>Fact</td><td>Notification and analytics.</td></tr>
              <tr><td>bazaar.inventory.commands</td><td>Command</td><td>Inventory, sent by the order saga.</td></tr>
              <tr><td>bazaar.payment.commands</td><td>Command</td><td>Payment, sent by the order saga.</td></tr>
              <tr><td>bazaar.dlq</td><td>Failure</td><td>A copy of a message a reader could not apply.</td></tr>
            </tbody>
          </table>
        </div>
        <p>Each topic has 3 partitions and replication factor 1, because this computer runs one Kafka broker. A repeated event id is ignored. That is at least once, not exactly once.</p>
      </section>

      <section id="books">
        <h2>Databases</h2>
        <p>
          One PostgreSQL server holds a separate database for each service, plus Keycloak. A foreign key stays inside that database. When an order mentions a product, it stores a copy of the product id. It does not join catalog_db. Readers copy Kafka events into their own tables and never open the order database.
        </p>
        <div className={styles.art}><BooksPicture /></div>
      </section>

      <section id="redis">
        <h2>Redis</h2>
        <p>
          Redis is a cache, a counter, and a socket fan-out. It is not where products, orders, or messages are kept. The only cached pages are a public product and the default first catalog list, for 60 seconds. Search, filters, later pages, and a seller’s own list go to PostgreSQL. Checkout sends <code>Bazaar-Read-Source: database</code> so the price skips the cache. If Redis does not answer within 300 milliseconds, the gateway still allows the call. The websites themselves use <code>cache: no-store</code>.
        </p>
        <div className={styles.art}><RedisPicture /></div>
      </section>

      <section id="ideas">
        <h2>Ideas versus this computer</h2>
        <p>A feature list can borrow a bigger name than the code uses. Of these fourteen lines, two match the name, seven are here in a smaller shape, and five are not built.</p>
        <div className={styles.art}><ConceptPicture /></div>
        <div className={styles.art}><DetailPictures /></div>
      </section>

      <section id="deploy">
        <h2>Docker and Kubernetes</h2>
        <p>
          This shop is Docker Compose on one machine. The images can be published, and a Helm chart can place eight of the apps on Kubernetes. That chart does not start PostgreSQL, Kafka, Redis, or Keycloak, and it does not schedule Seller Center, Admin Portal, recommendation, or analytics. No remote cluster, load balancer, certificate, or DNS name has been created. Kind and Compose must not run together on this computer.
        </p>
        <div className={styles.art}><DeployPicture /></div>
      </section>

      <section id="technique">
        <h2>How it stays honest</h2>
        <dl className={styles.terms}>
          <div>
            <dt>One repository, separate services</dt>
            <dd>Java desks use Spring Boot. Notices and chat use NestJS. Recommendations use Python. Reports use .NET. The three websites use Next.js.</dd>
          </div>
          <div>
            <dt>Gateway</dt>
            <dd>It forwards a path to the right room, checks the token’s signature, and limits how fast you can call. It does not decide the business rule.</dd>
          </div>
          <div>
            <dt>Own database</dt>
            <dd>One PostgreSQL server, a database per service. Checkout does not join their tables.</dd>
          </div>
          <div>
            <dt>Outbox and saga</dt>
            <dd>The order room can resume a checkout after a restart. A note that cannot be published is kept and marked dead. Delivery is at least once, not exactly once.</dd>
          </div>
          <div>
            <dt>Cookie</dt>
            <dd>The access token sits in an HTTP-only cookie named <code>bazaar_access</code>. The page script cannot read it. The server attaches it when it calls the counter.</dd>
          </div>
        </dl>
        <p className={styles.end}>
          Start at the <Link href="/">shop</Link>, the <Link href="/messages">inbox</Link>, or Seller Center on port 3002 with <code>seller</code> / <code>seller_local</code>.
        </p>
      </section>
    </article>
  );
}
