import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Container } from '@/components/layout/Container'
import { paths } from '@/routes/paths'

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-7">
      <h2 className="text-xl font-bold tracking-tight text-ink">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 leading-relaxed text-ink/85">{children}</div>
    </section>
  )
}

/**
 * A plain description of what the software does with personal data. Keep it in
 * step with the code. It does not replace the legal privacy policy, which must
 * be added before launch (see docs/PROGRESS.md).
 */
export default function PrivacyPage() {
  const link = 'font-semibold text-primary hover:underline'
  return (
    <Container className="max-w-3xl py-12 sm:py-16">
      <title>How we use your data | Uniquest</title>
      <h1 className="text-4xl font-bold tracking-tight text-ink">How we use your data</h1>
      <p className="mt-3 mb-8 text-lg text-ink-secondary">
        You can search Uniquest without an account. If you create one, this is what happens.
      </p>
      <Part title="What we store">
        <p>
          Your name, email address and an encrypted form of your password. If you choose to add
          them: what and where you want to study, your qualification and grade, English test scores,
          nationality, and budget.
        </p>
        <p>Every profile question is optional. Your account works without them.</p>
        <p>
          When you save something, track an application or add a date, we keep it until you delete
          it. We store the names of the documents you need, never the documents themselves. We also
          keep your notifications, for up to a year.
        </p>
        <p>
          Searches, financial plans and comparisons you save stay until you delete them too. If you
          use Find my university without an account, your answers stay in your browser tab. While
          results are worked out, your degree, subjects, countries and nationality are sent to our
          database, which doesn’t store them.
        </p>
      </Part>
      <Part title="What we use it for">
        <p>
          To log you in, email you about your account, and work out which programmes and
          scholarships fit you. We don’t sell personal data or use it for advertising.
        </p>
      </Part>
      <Part title="Who can see it">
        <p>
          Only you can see your profile, saved items and applications in Uniquest. Our editors,
          reviewers and administrators have no screen or permission that opens them.
        </p>
        <p>
          Uniquest’s accounts and database run on Supabase, which stores the data for us and sends
          account emails. As with any online service, whoever maintains the database can technically
          reach what is in it.
        </p>
      </Part>
      <Part title="Reminder emails">
        <p>
          You only get them if you switch them on under{' '}
          <Link to={paths.dashboardNotifications} className={link}>
            notifications
          </Link>
          . Your email address and the reminder then go to Resend, the service that delivers the
          email. Every email has a link that stops them without logging in.
        </p>
      </Part>
      <Part title="The assistant">
        <p>
          What you type to the assistant goes to OpenAI, which turns it into search settings. We
          send the messages of that chat and the settings found so far, never your name, email or
          saved profile. We ask OpenAI not to store them for later use. It may still keep them for a
          limited time to detect abuse.
        </p>
        <p>
          Uniquest doesn’t keep the chat. We note the time of each message for a day, to enforce the
          usage limits.
        </p>
      </Part>
      <Part title="Cookies and tracking">
        <p>
          We keep your login in your browser’s storage so you stay signed in, along with what you
          picked to compare and the currency you chose. There are no advertising or analytics
          trackers.
        </p>
      </Part>
      <Part title="Your choices">
        <p>
          Change your answers in your{' '}
          <Link to={paths.dashboardProfile} className={link}>
            profile
          </Link>
          . Download everything, or delete your account and all of its data, in{' '}
          <Link to={paths.dashboardSettings} className={link}>
            settings
          </Link>
          . Deletion is immediate in Uniquest. Copies in our provider’s backups disappear as those
          backups expire.
        </p>
      </Part>
    </Container>
  )
}
