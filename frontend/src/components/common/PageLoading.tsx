export function PageLoading({ label }: { label: string }) {
  return (
    <div className="fw-panel fw-page-loading" role="status">
      <span>{label}</span>
      <div aria-hidden="true" className="fw-page-loading-lines"><span /><span /><span /></div>
    </div>
  );
}
