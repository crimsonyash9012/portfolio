type Props = { to: number; from?: number; decimals?: number; className?: string };

/** Server-rendered final value; animated from `from` by text-reveal.ts. */
export function Counter({ to, from = 0, decimals = 0, className }: Props) {
  return (
    <span
      className={className}
      data-reveal="count"
      data-count-to={to}
      data-count-from={from}
      data-count-decimals={decimals}
    >
      {to.toFixed(decimals)}
    </span>
  );
}
