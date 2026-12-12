import { Button, makeStyles, tokens } from '@fluentui/react-components'
import { ArrowLeftRegular, CompassNorthwestRegular } from '@fluentui/react-icons'
import { Link } from 'react-router-dom'
import { EmptyState, Page } from '../components/ui'

const useStyles = makeStyles({
  wrap: {
    minHeight: '60vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: '520px',
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusXLarge,
    paddingTop: '12px',
    paddingBottom: '24px',
  },
})

export function NotFoundPage() {
  const styles = useStyles()
  return (
    <Page>
      <div className={styles.wrap}>
        <div className={styles.card}>
          <EmptyState
            icon={<CompassNorthwestRegular />}
            title="404 · 这里没有声音"
            description="页面可能已经移动，或者从未存在过。"
            action={
              <Link to="/">
                <Button appearance="primary" icon={<ArrowLeftRegular />}>
                  返回声音档案
                </Button>
              </Link>
            }
          />
        </div>
      </div>
    </Page>
  )
}
