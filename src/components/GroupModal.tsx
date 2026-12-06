import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { useToast } from '../context/ToastContext'
import type { Group } from '../types'
import { Modal } from './Modal'
import { Spinner } from './Feedback'

export const GROUP_COLORS = [
  '#4c9fe8',
  '#4ec38b',
  '#e0b252',
  '#a78bd9',
  '#e05c5c',
  '#5bc0be',
  '#8bb4e8',
  '#d98cb3',
]

export function GroupModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => Promise<void> | void
}) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(GROUP_COLORS[0])
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    try {
      await api.post<Group>('/api/groups', { name: name.trim(), color })
      await onCreated()
    } catch (error) {
      toast(error instanceof Error ? error.message : '创建分组失败', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      title="新建分组"
      subtitle="用颜色和名字整理你的声音档案。"
      onClose={onClose}
      size="small"
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={onClose} disabled={loading}>
            取消
          </button>
          <button type="submit" form="group-form" className="button button--primary" disabled={loading || !name.trim()}>
            {loading ? <Spinner size={16} /> : <Plus size={16} />}
            创建分组
          </button>
        </>
      }
    >
      <form id="group-form" onSubmit={submit} className="stack">
        <label className="field">
          <span>分组名称</span>
          <input
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="例如：课堂、灵感、会议"
            maxLength={40}
            autoFocus
          />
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
      </form>
    </Modal>
  )
}
