import { Folder, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { ConfirmModal } from '../components/ConfirmModal'
import { EmptyState, Spinner } from '../components/Feedback'
import { GROUP_COLORS, GroupModal } from '../components/GroupModal'
import { Modal } from '../components/Modal'
import { ReadOnlyNotice } from '../components/Text'
import { useLibrary } from '../context/LibraryContext'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import type { Group } from '../types'

export function GroupsPage() {
  const { session } = useSession()
  const { groups, groupsLoading, refreshGroups } = useLibrary()
  const { toast } = useToast()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Group | null>(null)
  const [deleting, setDeleting] = useState<Group | null>(null)

  const remove = async () => {
    if (!deleting) return
    try {
      await api.delete(`/api/groups/${deleting.id}`)
      await refreshGroups()
      setDeleting(null)
      toast('分组已删除', 'info')
    } catch (error) {
      toast(error instanceof Error ? error.message : '删除失败', 'error')
    }
  }

  return (
    <div className="page groups-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">GROUPS</span>
          <h1>自由分组</h1>
          <p>用颜色和名字把录音按场景归档。删除分组不会删除录音本身。</p>
        </div>
        {session?.canWrite && (
          <button className="button button--primary button--large" onClick={() => setCreateOpen(true)}>
            <Plus size={18} />
            新建分组
          </button>
        )}
      </header>

      {!session?.canWrite && <ReadOnlyNotice message="公开只读模式下可以查看分组，登录后才能新建或修改。" />}

      {groupsLoading && groups.length === 0 ? (
        <div className="groups-loading">
          <Spinner size={20} />
          正在读取分组…
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={Folder}
          title="还没有分组"
          description="创建一个分组，例如「课堂」「会议」「灵感」，之后录音时可以多选归档。"
          action={
            session?.canWrite ? (
              <button className="button button--primary" onClick={() => setCreateOpen(true)}>
                <Plus size={16} />
                新建第一个分组
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="group-grid">
          {groups.map(group => (
            <article className="group-card" key={group.id}>
              <span className="group-card__color" style={{ background: group.color }} />
              <div className="group-card__body">
                <h3>{group.name}</h3>
                <p>{group.recordingCount} 条录音</p>
              </div>
              <div className="group-card__actions">
                <Link to={`/?group=${group.id}`} className="button button--ghost button--small">
                  查看
                </Link>
                {session?.canWrite && (
                  <>
                    <button
                      className="icon-button icon-button--tiny"
                      onClick={() => setEditing(group)}
                      aria-label={`编辑分组 ${group.name}`}
                      title="编辑分组"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      className="icon-button icon-button--tiny"
                      onClick={() => setDeleting(group)}
                      aria-label={`删除分组 ${group.name}`}
                      title="删除分组"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {createOpen && (
        <GroupModal
          onClose={() => setCreateOpen(false)}
          onCreated={async () => {
            await refreshGroups()
            setCreateOpen(false)
          }}
        />
      )}

      {editing && (
        <GroupEditModal
          group={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await refreshGroups()
            setEditing(null)
            toast('分组已更新')
          }}
        />
      )}

      {deleting && (
        <ConfirmModal
          title={`删除「${deleting.name}」？`}
          message="分组会被删除，但里面的录音仍会保留，只是不再带有这个标记。"
          confirmLabel="删除分组"
          danger
          onClose={() => setDeleting(null)}
          onConfirm={remove}
        />
      )}
    </div>
  )
}

function GroupEditModal({
  group,
  onClose,
  onSaved,
}: {
  group: Group
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const [name, setName] = useState(group.name)
  const [color, setColor] = useState(group.color)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    setError(null)
    try {
      await api.patch(`/api/groups/${group.id}`, { name: name.trim(), color })
      await onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      title="编辑分组"
      subtitle="修改名称或标记颜色。"
      onClose={onClose}
      size="small"
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={onClose} disabled={loading}>
            取消
          </button>
          <button type="submit" form="group-edit-form" className="button button--primary" disabled={loading || !name.trim()}>
            {loading ? <Spinner size={16} /> : <Pencil size={16} />}
            保存修改
          </button>
        </>
      }
    >
      <form id="group-edit-form" onSubmit={submit} className="stack">
        <label className="field">
          <span>分组名称</span>
          <input value={name} onChange={event => setName(event.target.value)} maxLength={40} autoFocus required />
        </label>
        <div className="field">
          <span>标记颜色</span>
          <div className="color-picker">
            {GROUP_COLORS.map(item => (
              <button
                key={item}
                type="button"
                className={`color-swatch ${color === item ? 'color-swatch--active' : ''}`}
                style={{ background: item }}
                onClick={() => setColor(item)}
                aria-label={`选择颜色 ${item}`}
              />
            ))}
          </div>
        </div>
        {error && <div className="form-error">{error}</div>}
      </form>
    </Modal>
  )
}
