import { ArrowUpRight, NotebookPen, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuickAdd } from '@/components/Layout'
import { SortableTaskList, TaskRow, TaskSheet } from '@/components/Tasks'
import { Button, Card, Empty, IconButton, PageTitle, Segmented } from '@/components/ui'
import { addTask } from '@/lib/actions'
import { addDays, fmt, todayISO } from '@/lib/dates'
import { useCaptures, useTasks } from '@/lib/hooks'
import { useI18n } from '@/lib/i18n'
import { patch, remove } from '@/lib/store'
import type { Task } from '@/lib/types'

type Tab = 'today' | 'upcoming' | 'inbox' | 'done'

export default function Tasks() {
  const { t, lang } = useI18n()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'today'
  const setTab = (v: Tab) => setParams({ tab: v }, { replace: true })
  const [open, setOpen] = useState<Task | null>(null)
  const quick = useQuickAdd()
  const today = todayISO()
  const tasks = useTasks()
  const captures = useCaptures().filter((c) => !c.processed)

  const overdue = tasks.filter((x) => !x.done && x.date && x.date < today)
  const todayTasks = tasks.filter((x) => x.date === today)
  const upcoming = tasks.filter((x) => !x.done && x.date && x.date > today)
  const inbox = tasks.filter((x) => !x.done && !x.date)
  const done = tasks
    .filter((x) => x.done)
    .sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''))
    .slice(0, 60)

  const groups = upcoming.reduce<Record<string, Task[]>>((acc, x) => {
    ;(acc[x.date!] ||= []).push(x)
    return acc
  }, {})

  const label = (d: string) =>
    d === addDays(today, 1) ? t('postpone') : fmt(d, lang, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div>
      <PageTitle
        title={t('tasks')}
        right={<Button onClick={() => quick('task')}><Plus size={16} />{t('addTask')}</Button>}
      />
      <Segmented
        className="mb-5"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'today', label: `${t('today')} · ${todayTasks.filter((x) => !x.done).length + overdue.length}` },
          { value: 'upcoming', label: `${t('upcoming')} · ${upcoming.length}` },
          { value: 'inbox', label: `${t('inbox')} · ${inbox.length + captures.length}` },
          { value: 'done', label: t('completed') },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {tab === 'today' && (
          <>
            {overdue.length > 0 && (
              <Card className="border-danger/20">
                <h3 className="mb-2 text-sm font-semibold text-danger">{t('overdue')}</h3>
                <div className="-mx-1">{overdue.map((x) => <TaskRow key={x.id} task={x} onOpen={setOpen} showDate />)}</div>
              </Card>
            )}
            <Card>
              <h3 className="mb-2 text-sm font-semibold">{fmt(today, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
              {todayTasks.length ? <SortableTaskList tasks={todayTasks} onOpen={setOpen} /> : <Empty>{t('noSchedule')}</Empty>}
            </Card>
          </>
        )}

        {tab === 'upcoming' &&
          (Object.keys(groups).length ? (
            Object.keys(groups).sort().map((d) => (
              <Card key={d}>
                <h3 className="mb-2 text-sm font-semibold">{label(d)}</h3>
                <SortableTaskList tasks={groups[d]} onOpen={setOpen} />
              </Card>
            ))
          ) : (
            <Empty>—</Empty>
          ))}

        {tab === 'inbox' && (
          <>
            <Card>
              <h3 className="mb-2 text-sm font-semibold">{t('someday')}</h3>
              {inbox.length ? <SortableTaskList tasks={inbox} onOpen={setOpen} /> : <Empty>—</Empty>}
            </Card>
            <Card>
              <h3 className="mb-2 text-sm font-semibold">{t('notesIdeas')}</h3>
              {captures.length === 0 && <Empty>—</Empty>}
              <ul className="-mx-1">
                {captures.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-2xl px-1 py-2 hover:bg-soft/70">
                    {c.kind === 'idea' ? <Sparkles size={16} className="shrink-0 text-accent" /> : <NotebookPen size={16} className="shrink-0 text-mute" />}
                    <span className="flex-1 text-[14.5px]">{c.text}</span>
                    <IconButton
                      title={t('toTask')}
                      aria-label={t('toTask')}
                      onClick={async () => {
                        await addTask({ title: c.text, date: today })
                        await patch('captures', c.id, { processed: true })
                      }}
                    >
                      <ArrowUpRight size={16} />
                    </IconButton>
                    <IconButton aria-label={t('delete')} onClick={() => remove('captures', c.id)} className="text-mute">
                      <Trash2 size={15} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}

        {tab === 'done' && (
          <Card className="lg:col-span-2">
            {done.length ? (
              <div className="-mx-1">{done.map((x) => <TaskRow key={x.id} task={x} onOpen={setOpen} showDate />)}</div>
            ) : (
              <Empty>—</Empty>
            )}
          </Card>
        )}
      </div>
      <TaskSheet task={open} onClose={() => setOpen(null)} />
    </div>
  )
}
