import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Briefcase,
  Code2,
  GraduationCap,
  Megaphone,
  Palette,
  PhoneCall,
} from 'lucide-react';
import { PageHero } from '@/components/visuals/PageHero';
import { CareersVisual } from '@/components/visuals/PageVisuals';
import { SITE_CONFIG } from '@/data/siteData';
import { CAREERS_APPLY_URL, CAREERS_STATUS_URL } from '@/data/careers';

// The areas below match choices in the Afra application form. They are areas of work, not open vacancies.
const AREAS = [
  { icon: Code2, title: 'Web development', text: 'Custom-coded business websites and online stores, written by hand instead of on page builders.' },
  { icon: Megaphone, title: 'Digital marketing', text: 'Local SEO, Google Business Profiles, Meta Ads and social media for businesses in Tamil Nadu.' },
  { icon: Palette, title: 'Design and video editing', text: 'Website visuals, ad creatives, social posts and reels for client brands.' },
  { icon: PhoneCall, title: 'Telecalling and sales', text: 'Talking to business owners, understanding what they need and explaining our published prices.' },
];

const CHECKLIST = [
  'Your mobile or WhatsApp number, because that is how the team contacts you',
  'Your college or last institution, degree and year of study',
  'The area of work you are interested in',
  'A resume in PDF or Word, up to 2 MB, or a portfolio link if you have one',
];

function ApplyLink({ label }: { label: string }) {
  return (
    <a
      href={CAREERS_APPLY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center gap-2 bg-[#FFE600] hover:bg-[#FFD000] text-black font-extrabold text-sm px-7 py-3.5 rounded-xl transition-colors"
    >
      {label} <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function CareersPage() {
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'careers-schema';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://bmtechx.in/' },
        { '@type': 'ListItem', position: 2, name: 'Careers', item: 'https://bmtechx.in/careers/' },
      ],
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, []);

  return (
    <div className="py-12 px-4 max-w-5xl mx-auto space-y-16">
      <nav aria-label="Breadcrumb" className="text-xs text-bm-ink-faint flex items-center gap-2">
        <Link to="/" className="hover:text-bm-navy">Home</Link>
        <span>/</span>
        <span className="text-bm-ink font-semibold">Careers</span>
      </nav>

      <PageHero visual={<CareersVisual />}>
        <h1 className="text-4xl sm:text-5xl font-extrabold text-bm-navy-deep tracking-tight">
          Careers at BM TechX in Puducherry
        </h1>
        <p className="text-lg text-bm-ink leading-relaxed">
          Work on websites, SEO, ads and social media for real businesses in Tamil Nadu. Students can apply for an
          internship, and experienced people can apply for a full-time job.
        </p>
        <ApplyLink label="Apply now" />
        <p className="text-sm text-bm-ink-muted">
          Applications open on the careers site of Afra Ventures Private Limited, the company behind BM TechX.
        </p>
      </PageHero>

      <section className="space-y-6">
        <h2 className="text-2xl font-bold text-bm-navy-deep">Two ways to join</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-bm-line shadow-sm space-y-3">
            <GraduationCap className="w-8 h-8 text-bm-navy" aria-hidden="true" />
            <h3 className="text-xl font-bold text-bm-navy-deep">Internship</h3>
            <p className="text-sm text-bm-ink-muted leading-relaxed">
              For students and fresh learners. Interns receive a certificate that anyone can verify online.
            </p>
          </div>
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-bm-line shadow-sm space-y-3">
            <Briefcase className="w-8 h-8 text-bm-navy" aria-hidden="true" />
            <h3 className="text-xl font-bold text-bm-navy-deep">Full-time job</h3>
            <p className="text-sm text-bm-ink-muted leading-relaxed">
              For people ready to join the team. Add your work experience and notice period in the form.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-bm-navy-deep">Areas you can apply for</h2>
          <p className="text-sm text-bm-ink-muted">
            Choose one in the form. If yours is not here, the form also has HR, accounts and an &ldquo;Other&rdquo; option.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {AREAS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-white p-6 rounded-2xl border border-bm-line shadow-sm flex items-start gap-4">
              <Icon className="w-6 h-6 text-bm-navy shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-bm-navy-deep">{title}</h3>
                <p className="text-sm text-bm-ink-muted leading-relaxed">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-bm-line p-6 sm:p-8 space-y-5">
        <h2 className="text-2xl font-bold text-bm-navy-deep">Keep these ready</h2>
        <ul className="list-disc pl-5 space-y-2 text-sm text-bm-ink leading-relaxed marker:text-bm-navy">
          {CHECKLIST.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="text-sm text-bm-ink-muted">Our office is at {SITE_CONFIG.address}.</p>
      </section>

      <section className="bg-bm-navy-deep text-white p-8 sm:p-10 rounded-2xl text-center space-y-6">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight !text-white">Ready to apply?</h2>
        <p className="text-sm text-white/80 max-w-xl mx-auto">
          Fill in the form and save the reference number you get at the end. You will need it at the interview.
        </p>
        <ApplyLink label="Open the application form" />
        <p className="text-sm text-white/80">
          Already applied?{' '}
          <a href={CAREERS_STATUS_URL} target="_blank" rel="noopener noreferrer" className="text-[#FFE600] font-semibold underline underline-offset-2">
            Check your application status
          </a>
        </p>
      </section>
    </div>
  );
}

export default CareersPage;
