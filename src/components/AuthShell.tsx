import { makeStyles, tokens } from '@fluentui/react-components'
import {
  CalendarLtrRegular,
  MicRegular,
  SearchRegular,
  ShieldCheckmarkRegular,
  SparkleRegular,
} from '@fluentui/react-icons'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { BrandMark } from './Brand'
import { Eyebrow } from './ui'

const useStyles = makeStyles({
  page: {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: tokens.colorNeutralBackground1,
  },
  aside: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    width: '46%',
    maxWidth: '620px',
    paddingTop: '36px',
    paddingBottom: '28px',
    paddingLeft: '44px',
    paddingRight: '44px',
    overflow: 'hidden',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    '@media (max-width: 900px)': {
      display: 'none',
    },
  },
  glow: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    backgroundImage: `radial-gradient(circle at 16% 0%, ${tokens.colorBrandBackground2}, transparent 52%), radial-gradient(circle at 90% 100%, ${tokens.colorBrandBackground2}, transparent 46%)`,
    opacity: '0.8',
  },
  brandRow: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    color: tokens.colorNeutralForeground1,
  },
  brandText: {
    display: 'flex',
    flexDirection: 'column',
    lineHeight: 1,
  },
  brandName: {
    fontSize: '19px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.04em',
  },
  brandSub: {
    marginTop: '5px',
    fontSize: '8px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.24em',
    color: tokens.colorNeutralForeground4,
  },
  asideBody: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    rowGap: '18px',
    paddingTop: '32px',
    paddingBottom: '32px',
  },
  headline: {
    margin: 0,
    fontFamily: tokens.fontFamilyBase,
    fontSize: '36px',
    lineHeight: '46px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '-0.02em',
    color: tokens.colorNeutralForeground1,
  },
  asideText: {
    margin: 0,
    maxWidth: '40ch',
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase400,
    color: tokens.colorNeutralForeground3,
  },
  wave: {
    display: 'flex',
    alignItems: 'flex-end',
    columnGap: '3px',
    height: '88px',
    marginTop: '8px',
    paddingTop: '8px',
    paddingBottom: '8px',
  },
  waveBar: {
    flex: '1 1 0',
    minWidth: '2px',
    backgroundColor: tokens.colorBrandBackground,
    opacity: '0.6',
    borderRadius: '2px',
    animationName: 'soundnote-wave',
    animationDuration: '2.4s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  features: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '10px',
    margin: 0,
    padding: 0,
    listStyleType: 'none',
  },
  feature: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground2,
  },
  featureIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    flexShrink: 0,
    fontSize: '15px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusMedium,
  },
  asideFoot: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  panel: {
    display: 'flex',
    flexGrow: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: '40px',
    paddingBottom: '32px',
    paddingLeft: '24px',
    paddingRight: '24px',
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '10px',
    width: '100%',
    maxWidth: '400px',
    animationName: 'soundnote-rise',
    animationDuration: '0.4s',
  },
  cardTitle: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '34px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  cardSubtitle: {
    margin: 0,
    marginBottom: '6px',
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground3,
  },
  children: {
    marginTop: '6px',
  },
  cardFooter: {
    marginTop: '14px',
    paddingTop: '14px',
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  copyright: {
    margin: 0,
    marginTop: '32px',
    fontSize: '11px',
    color: tokens.colorNeutralForeground4,
  },
})

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}) {
  const styles = useStyles()
  return (
    <div className={styles.page}>
      <section className={styles.aside}>
        <div className={styles.glow} aria-hidden="true" />
        <Link to="/" className={styles.brandRow}>
          <BrandMark large />
          <span className={styles.brandText}>
            <span className={styles.brandName}>声笺</span>
            <span className={styles.brandSub}>SOUNDNOTE</span>
          </span>
        </Link>

        <div className={styles.asideBody}>
          <Eyebrow icon={<SparkleRegular />}>YOUR VOICE, KEPT</Eyebrow>
          <h1 className={styles.headline}>
            把说过的话，
            <br />
            留在时间里。
          </h1>
          <p className={styles.asideText}>录音、转写、分组与搜索。声音不再是一段无法检索的空白。</p>

          <div className={styles.wave} aria-hidden="true">
            {Array.from({ length: 42 }, (_, index) => (
              <i
                key={index}
                className={styles.waveBar}
                style={{
                  height: `${18 + Math.abs(Math.sin(index * 0.72)) * 62}%`,
                  animationDelay: `${index * 38}ms`,
                }}
              />
            ))}
          </div>

          <ul className={styles.features}>
            <li className={styles.feature}>
              <span className={styles.featureIcon}>
                <MicRegular />
              </span>
              直接录制，或上传已有音频
            </li>
            <li className={styles.feature}>
              <span className={styles.featureIcon}>
                <SearchRegular />
              </span>
              在每一句话里全文搜索
            </li>
            <li className={styles.feature}>
              <span className={styles.featureIcon}>
                <CalendarLtrRegular />
              </span>
              日历回看每一天的声音
            </li>
          </ul>
        </div>

        <div className={styles.asideFoot}>
          <ShieldCheckmarkRegular />
          单用户 · 数据保存在你自己的服务器
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.card}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className={styles.cardTitle}>{title}</h2>
          <p className={styles.cardSubtitle}>{subtitle}</p>
          <div className={styles.children}>{children}</div>
          {footer && <div className={styles.cardFooter}>{footer}</div>}
        </div>
        <p className={styles.copyright}>声笺 Soundnote · 你的私人声音档案</p>
      </section>
    </div>
  )
}
