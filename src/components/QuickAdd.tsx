import { ArrowUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { addTask } from '@/lib/actions'
import { addDays, todayISO } from '@/lib/dates'
import { useI18n } from '@/lib/i18n'
import { save, uid } from '@/lib/store'
import type { Capture } from '@/lib/types'
import { Chip, Segmented, Sheet } from './ui'

type Kind = 'task' | 'note' | 'idea'

/** One button to capture anything in a few seconds. */
export default function QuickAdd({ open, onClose, initialKind }: { open: boolean; onClose: () => void; initialKind: 'task' | 'note' }) {
  const { t } = useI18n()
  const [kind, setKind] = useState<Kind>(initialKind)
  const [text, setText] = useState('')
  const [when, setWhen] = useState<'today' | 'tomorrow' | 'none'>('today')
  const [time, setTime] = useState('')
  const [priority, setPriority] = useState<1 | 2 | 3>(2)
  const [flash, setFlash] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setKind(initialKind)
      setTimeout(() => input.current?.focus(), 80)
    }
  }, [open, initialKind])

  const submit = async (keepOpen = false) => {
    const v = text.trim()
    if (!v) return
    if (kind === 'task') {
      await addTask({
        title: v,
        date: when === 'today' ? todayISO() : when === 'tomorrow' ? addDays(todayISO(), 1) : null,
        time: time || null,
        priority,
      })
    } else {
      await save<Capture>('captures', { id: uid(), text: v, kind, processed: false })
    }
    setText('')
    setTime('')
    setPriority(2)
    setFlash(true)
    setTimeout(() => setFlash(false), 900)
    if (!keepOpen) onClose()
    else input.current?.focus()
  }

  return (
    <Sheet open={open} onClose={onClose} title={t('quickCapture')}>
      <div className="space-y-4 pb-2">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'task', label: t('task') },
            { value: 'note', label: t('note') },
            { value: 'idea', label: t('idea') },
          ]}
        />
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit(true)
          }}
          className="flex items-center gap-2 rounded-2xl border border-line bg-soft/60 p-1.5 ps-4 focus-within:border-ink2/40"
        >
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('capturePh')}
            className="h-10 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute"
            enterKeyHint="send"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-bg transition disabled:opacity-30"
            aria-label={t('save')}
          >
            <ArrowUp size={18} />
          </button>
        </form>

        {kind === 'task' && (
          <div className="space-y-3">
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              <Chip active={when === 'today'} onClick={() => setWhen('today')}>{t('today')}</Chip>
              <Chip active={when === 'tomorrow'} onClick={() => setWhen('tomorrow')}>{t('postpone')}</Chip>
              <Chip active={when === 'none'} onClick={() => setWhen('none')}>{t('someday')}</Chip>
              <span className="mx-1 w-px shrink-0 bg-line" />
              <Chip active={priority === 1} onClick={() => setPriority(priority === 1 ? 2 : 1)}>! {t('high')}</Chip>
            </div>
            {when !== 'none' && (
              <label className="flex items-center gap-3 text-sm text-mute">
                {t('time')}
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="field max-w-[140px] py-1.5" />
              </label>
            )}
          </div>
        )}
        <p className={`h-4 text-center text-xs font-medium text-ok transition-opacity ${flash ? 'opacity-100' : 'opacity-0'}`}>
          ✓ {t('captured')}
        </p>
      </div>
    </Sheet>
  )
}
