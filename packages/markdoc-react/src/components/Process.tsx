import { useMemo } from 'react'
import { useMarkdocRuntime } from '../context/MarkdocProvider'
import { ProcessView, type ProcessViewProps } from '../process/ProcessView'
import { validateProcessDocument } from '../process/validate'

export type ProcessProps = Omit<ProcessViewProps, 'document'> & { spec?: unknown }

/** Safe entry point for untrusted Markdoc or React props. */
export function Process({ spec, alt, theme, ...props }: ProcessProps) {
  const runtime = useMarkdocRuntime()
  const result = useMemo(() => validateProcessDocument(spec), [spec])
  const description = typeof alt === 'string' && alt.trim() ? alt.slice(0, 240) : 'Business process'
  if (!result.ok) return <p className="md-process-fallback">{description}. Process unavailable.</p>
  return <ProcessView {...props} document={result.spec} alt={description} theme={theme ?? runtime.theme} />
}
