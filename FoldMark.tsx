export function FoldMark({ className = "" }: { className?: string }) {
  return (
    <i
      className={["foldMark", className].filter(Boolean).join(" ")}
      aria-hidden="true"
    />
  );
}
