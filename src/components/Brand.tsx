import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components'

const useStyles = makeStyles({
  mark: {
    display: 'inline-flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: '2px',
    width: '26px',
    height: '24px',
  },
  bar: {
    display: 'block',
    width: '2.5px',
    height: '36%',
    backgroundColor: tokens.colorBrandBackground,
    ...{ borderRadius: '999px' },
    ':nth-child(2)': {
      height: '66%',
      backgroundColor: tokens.colorBrandForeground1,
    },
    ':nth-child(3)': {
      height: '100%',
    },
    ':nth-child(4)': {
      height: '70%',
      backgroundColor: tokens.colorBrandForeground1,
    },
    ':nth-child(5)': {
      height: '44%',
    },
  },
  large: {
    columnGap: '3px',
    width: '38px',
    height: '34px',
  },
  largeBar: {
    width: '3.5px',
  },
})

export function BrandMark({ large = false }: { large?: boolean }) {
  const styles = useStyles()
  return (
    <span className={mergeClasses(styles.mark, large && styles.large)} aria-hidden="true">
      {[0, 1, 2, 3, 4].map(index => (
        <i key={index} className={mergeClasses(styles.bar, large && styles.largeBar)} />
      ))}
    </span>
  )
}
