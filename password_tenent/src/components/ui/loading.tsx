import { Loader2 } from "lucide-react"

interface LoadingProps {
  text?: string
  className?: string
}

export function Loading({ text = "", className = "" }: LoadingProps) {
  return (
    <div className={`flex items-center justify-center ${className}`}>
      <Loader2 className="h-5 w-5 animate-spin mr-2" />
      {text && <span>{text}</span>}
    </div>
  )
}
