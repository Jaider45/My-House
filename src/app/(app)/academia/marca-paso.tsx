import { cx } from "@/components/ui";

/** Círculo con el número de la lección, o un chulo si ya la viste. */
export function MarcaPaso({ numero, hecha, actual }: { numero: number; hecha: boolean; actual: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold",
        hecha ? "border-ok bg-ok text-white" : actual ? "border-monte bg-monte text-arena" : "border-control",
      )}
    >
      {hecha ? (
        <>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12l5 5 9-10" />
          </svg>
          <span className="sr-only">Vista</span>
        </>
      ) : (
        numero
      )}
    </span>
  );
}
