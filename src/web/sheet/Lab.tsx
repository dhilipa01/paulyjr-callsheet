import type { PageOptions } from './SheetPage'

type Choice = { key: string; label: string; values: { value: string; label: string }[]; current: string }

// The lab bar edits the URL, so a state is always a link you can reopen or compare.
export function Lab({
  options,
  params,
  sample,
}: {
  options: PageOptions
  params: URLSearchParams
  sample: 'real' | 'busy'
}) {
  const groups: Choice[] = [
    {
      key: 'sample',
      label: 'Day',
      current: sample,
      values: [
        { value: 'real', label: 'Real sample' },
        { value: 'busy', label: 'Busy day' },
      ],
    },
    {
      key: 'tier',
      label: 'Link',
      current: options.tier,
      values: [
        { value: 'priv', label: 'Privileged' },
        { value: 'view', label: 'View' },
      ],
    },
    {
      key: 'edit',
      label: 'Mode',
      current: params.get('edit') === '1' ? '1' : '0',
      values: [
        { value: '0', label: 'Reading' },
        { value: '1', label: 'Editing' },
      ],
    },
    {
      key: 'clock',
      label: 'Clock',
      current: options.hour12 ? '12' : '24',
      values: [
        { value: '12', label: 'AM/PM' },
        { value: '24', label: '24 h' },
      ],
    },
  ]

  const href = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    next.set(key, value)
    next.set('lab', '1')
    return `?${next.toString()}`
  }

  return (
    <nav className="lab" aria-label="Preview controls">
      {groups.map((group) => (
        <div className="lab__group" key={group.key}>
          <span>{group.label}</span>
          {group.values.map((choice) => (
            <a
              key={choice.value}
              href={href(group.key, choice.value)}
              aria-current={group.current === choice.value ? 'true' : undefined}
            >
              {choice.label}
            </a>
          ))}
        </div>
      ))}
    </nav>
  )
}
