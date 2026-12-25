export function Spinner({ label = "読み込み中" }: { label?: string }) {
  return (
    <p role="status">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3a9 9 0 1 1-9 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        >
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 12 12"
            to="360 12 12"
            dur="1s"
            repeatCount="indefinite"
          />
        </path>
      </svg>{" "}
      {label}
    </p>
  );
}
