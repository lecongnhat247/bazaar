import styles from "../seller.module.css";

export default function MessagesPage() {
  return (
    <main>
      <p className={styles.kicker}>Customer messages</p>
      <h1 className={styles.title}>No inbox</h1>
      <p className={styles.lede}>
        This shop does not store messages between a customer and a seller. Order notices stay with the customer. They are not a conversation, and this desk does not send email.
      </p>
    </main>
  );
}
