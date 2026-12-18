import { useRef } from "react"
import { MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export interface MenuAction {
  label: string
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
}

interface ActionsMenuProps {
  label: string
  actions: MenuAction[]
  triggerRef: React.RefObject<HTMLButtonElement | null>
}

/**
 * Runs the chosen action once the menu has closed and handed focus back.
 * Running it earlier lets the closing menu take focus from a field the action
 * opens.
 */
export function ActionsMenu({ label, actions, triggerRef }: ActionsMenuProps) {
  const chosen = useRef<MenuAction>(null)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={triggerRef}
          size="icon-sm"
          variant="ghost"
          aria-label={label}
          className="text-muted-foreground"
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        onCloseAutoFocus={() => {
          const action = chosen.current
          chosen.current = null
          if (action) setTimeout(action.onSelect)
        }}
      >
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.label}
            variant={action.destructive ? "destructive" : "default"}
            disabled={action.disabled}
            onSelect={() => {
              chosen.current = action
            }}
          >
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
