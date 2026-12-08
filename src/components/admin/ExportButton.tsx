import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { buildExport } from '@/features/admin/import-export'
import type { EntityKey } from '@/features/admin/types'
import { downloadText, fileDate } from '@/lib/download'
import { notify } from '@/lib/notice'

/** Every record of a kind, whatever its status, as a CSV file. */
export function ExportButton({ entity }: { entity: EntityKey }) {
  const [busy, setBusy] = useState(false)
  return (
    <Button
      variant="outline"
      loading={busy}
      onClick={async () => {
        setBusy(true)
        try {
          downloadText(`uniquest-${entity}-${fileDate()}.csv`, await buildExport(entity))
        } catch (e) {
          notify({
            text: e instanceof Error ? e.message : 'The export failed. Please try again.',
            tone: 'error',
          })
        } finally {
          setBusy(false)
        }
      }}
    >
      <Download aria-hidden="true" />
      Export CSV
    </Button>
  )
}
