import { Button, Field, Input, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { AddRegular } from '@fluentui/react-icons'
import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { useToast } from '../context/ToastContext'
import type { Group } from '../types'
import { Modal } from './Modal'
import { Spinner } from './ui'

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

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '18px',
  },
  swatches: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '8px',
    rowGap: '8px',
  },
  swatch: {
    width: '30px',
    height: '30px',
    padding: 0,
    border: '2px solid transparent',
    borderRadius: '50%',
    cursor: 'pointer',
    transitionProperty: 'transform, box-shadow',
    transitionDuration: '0.12s',
    ':hover': {
      transform: 'scale(1.08)',
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorBrandStroke1}`,
      outlineOffset: '2px',
    },
  },
  swatchActive: {
    boxShadow: `0 0 0 2px ${tokens.colorNeutralBackground3}, 0 0 0 4px ${tokens.colorNeutralForeground2}`,
  },
})

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const styles = useStyles()
  return (
    <div className={styles.swatches}>
      {GROUP_COLORS.map(item => (
        <button
          key={item}
          type="button"
          className={mergeClasses(styles.swatch, value === item && styles.swatchActive)}
          style={{ backgroundColor: item }}
          onClick={() => onChange(item)}
          aria-label={`选择颜色 ${item}`}
          aria-pressed={value === item}
        />
      ))}
    </div>
  )
}

export function GroupModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => Promise<void> | void
}) {
  const styles = useStyles()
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
          <Button appearance="secondary" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button
            type="submit"
            form="group-form"
            appearance="primary"
            disabled={loading || !name.trim()}
            icon={loading ? <Spinner size={16} /> : <AddRegular />}
          >
            创建分组
          </Button>
        </>
      }
    >
      <form id="group-form" onSubmit={submit} className={styles.form}>
        <Field label="分组名称" required>
          <Input
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="例如：课堂、灵感、会议"
            maxLength={40}
            autoFocus
          />
        </Field>
        <Field label="标记颜色">
          <ColorPicker value={color} onChange={setColor} />
        </Field>
      </form>
    </Modal>
  )
}
