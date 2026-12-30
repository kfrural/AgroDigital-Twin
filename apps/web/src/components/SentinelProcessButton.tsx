import { useSentinelProcess } from "@/hooks/useSentinelProcess";

interface SentinelProcessButtonProps {
  propertyId: string;
  className?: string;
}

export function SentinelProcessButton({ propertyId, className = "" }: SentinelProcessButtonProps) {
  const { mutate, isPending } = useSentinelProcess(propertyId);

  return (
    <button
      type="button"
      className={`button primary ${className}`}
      onClick={() => mutate({})}
      disabled={isPending}
      aria-busy={isPending}
      aria-disabled={isPending}
    >
      {isPending ? "Processando..." : "Processar Sentinel-2"}
    </button>
  );
}