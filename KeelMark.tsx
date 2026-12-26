export function KeelMark({ className = "" }: { className?: string }) {
  return (
    <i
      className={["keelMark", className].filter(Boolean).join(" ")}
      aria-hidden="true"
    />
  );
}
