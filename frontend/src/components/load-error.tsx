import { Button } from "@/components/ui/button"

interface LoadErrorProps {
  message: string
  onRetry: () => void
}

export function LoadError({ message, onRetry }: LoadErrorProps) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 py-2">
      <p className="text-sm">{message}</p>
      <Button
        variant="outline"
        size="sm"
        className="h-11 md:h-8"
        onClick={onRetry}
      >
        Try again
      </Button>
    </div>
  )
}
