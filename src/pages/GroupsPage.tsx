import { Button, Field, Input, makeStyles, tokens } from '@fluentui/react-components'
import { AddRegular, DeleteRegular, EditRegular, FolderRegular } from '@fluentui/react-icons'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { ConfirmModal } from '../components/ConfirmModal'
import { ColorPicker, GroupModal } from '../components/GroupModal'
import { Modal } from '../components/Modal'
import { EmptyState, ErrorBar, Page, PageHeader, ReadOnlyNotice, Spinner } from '../components/ui'
import { useLibrary } from '../context/LibraryContext'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import type { Group } from '../types'

const useStyles = makeStyles({
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 340px))',
    justifyContent: 'start',
    columnGap: '16px',
    rowGap: '16px',
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '14px',
    padding: '16px',
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusXLarge,
    transitionProperty: 'border-color, background-color',
    transitionDuration: '0.14s',
    ':hover': {
      border: `1px solid ${tokens.colorNeutralStroke1}`,
      backgroundColor: tokens.colorNeutralBackground3Hover,
    },
  },
  cardTop: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '12px',
    minWidth: 0,
  },
  colorBar: {
    flexShrink: 0,
    width: '10px',
    height: '38px',
    borderRadius: '999px',
  },
  cardBody: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
    flexGrow: 1,
    minWidth: 0,
  },
  cardTitle: {
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  cardMeta: {
    margin: 0,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    fontVariantNumeric: 'tabular-nums',
  },
  cardActions: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
  },
  viewLink: {
    paddingTop: '4px',
    paddingBottom: '4px',
    paddingLeft: '8px',
    paddingRight: '8px',
    fontSize: '12px',
    color: tokens.colorBrandForeground1,
    borderRadius: tokens.borderRadiusMedium,
    ':hover': {
      textDecoration: 'underline',
    },
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    justifyContent: 'center',
    padding: '48px',
    color: tokens.colorNeutralForeground3,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '18px',
  },
})

export function GroupsPage() {
  const styles = useStyles()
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
    <Page>
      <PageHeader
        eyebrow="GROUPS"
        title="自由分组"
        description="用颜色和名字把录音按场景归档。删除分组不会删除录音本身。"
        actions={
          session?.canWrite ? (
            <Button appearance="primary" size="large" icon={<AddRegular />} onClick={() => setCreateOpen(true)}>
              新建分组
            </Button>
          ) : undefined
        }
      />

      {!session?.canWrite && (
        <ReadOnlyNotice message="公开只读模式下可以查看分组，登录后才能新建或修改。" />
      )}

      {groupsLoading && groups.length === 0 ? (
        <div className={styles.loading}>
          <Spinner size={20} />
          正在读取分组…
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<FolderRegular />}
          title="还没有分组"
          description="创建一个分组，例如「课堂」「会议」「灵感」，之后录音时可以多选归档。"
          action={
            session?.canWrite ? (
              <Button appearance="primary" icon={<AddRegular />} onClick={() => setCreateOpen(true)}>
                新建第一个分组
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className={styles.grid}>
          {groups.map(group => (
            <article className={styles.card} key={group.id}>
              <div className={styles.cardTop}>
                <span className={styles.colorBar} style={{ backgroundColor: group.color }} />
                <div className={styles.cardBody}>
                  <h3 className={styles.cardTitle}>{group.name}</h3>
                  <p className={styles.cardMeta}>{group.recordingCount} 条录音</p>
                </div>
              </div>
              <div className={styles.cardActions}>
                <Link to={`/?group=${group.id}`} className={styles.viewLink}>
                  查看
                </Link>
                {session?.canWrite && (
                  <>
                    <Button
                      appearance="subtle"
                      size="small"
                      aria-label={`编辑分组 ${group.name}`}
                      icon={<EditRegular />}
                      onClick={() => setEditing(group)}
                    />
                    <Button
                      appearance="subtle"
                      size="small"
                      aria-label={`删除分组 ${group.name}`}
                      icon={<DeleteRegular />}
                      onClick={() => setDeleting(group)}
                    />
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
    </Page>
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
  const styles = useStyles()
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
          <Button appearance="secondary" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button
            type="submit"
            form="group-edit-form"
            appearance="primary"
            disabled={loading || !name.trim()}
            icon={loading ? <Spinner size={16} /> : <EditRegular />}
          >
            保存修改
          </Button>
        </>
      }
    >
      <form id="group-edit-form" onSubmit={submit} className={styles.form}>
        <Field label="分组名称" required>
          <Input
            value={name}
            onChange={event => setName(event.target.value)}
            maxLength={40}
            autoFocus
            required
          />
        </Field>
        <Field label="标记颜色">
          <ColorPicker value={color} onChange={setColor} />
        </Field>
        {error && <ErrorBar message={error} />}
      </form>
    </Modal>
  )
}
