import styles from "../app/admin.module.css";

export function PageHeader({ kicker, title, lede }: { kicker: string; title: string; lede: string }) {
  return (
    <>
      <p className={styles.kicker}>{kicker}</p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.lede}>{lede}</p>
    </>
  );
}

export function Badge({ status }: { status: string }) {
  return <span className={styles.badge} data-status={status}>{status}</span>;
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  if (pages <= 1) {
    return null;
  }
  return (
    <div className={styles.pager}>
      <button className={styles.quiet} type="button" disabled={page <= 0} onClick={() => onPage(page - 1)}>Previous</button>
      <span>{page + 1} / {pages}</span>
      <button className={styles.quiet} type="button" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

export function Empty({ children }: { children: string }) {
  return <p className={styles.empty}>{children}</p>;
}
