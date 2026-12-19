
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  FileText,
  FolderTree,
  Globe,
  Layers,
  Lock,
  Search,
  Share2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';

import PublicLayout from '../layouts/PublicLayout';
import { fetchPlatformMeta, fetchSystemHealth } from '../services/api';

const problemCards = [
  {
    title: 'Scattered Notes Across Chats & Drives',
    description:
      'Important PDFs, lab manuals, and question papers get buried inside messaging groups and temporary links every semester.',
  },
  {
    title: 'Lost Academic Context',
    description:
      'Generic file drives do not preserve college, programme, department, semester, subject, and syllabus unit structure.',
  },
  {
    title: 'Duplicate Files & Outdated Versions',
    description:
      'Downloading copies breaks attribution and leaves students revising from stale notes when an author fixes mistakes.',
  },
];

const notebookBenefits = [
  {
    icon: Lock,
    title: 'Private by Default',
    text: 'Every uploaded PDF, slide deck, DOC, or image starts strictly PRIVATE inside your personal notebook.',
  },
  {
    icon: FolderTree,
    title: 'Nested Subject Folders',
    text: 'Organise notes cleanly by college, semester, subject, unit, and custom nested folders.',
  },
  {
    icon: BookMarked,
    title: 'Built-in Reader & Bookmarks',
    text: 'Read documents right in the browser with page navigation, zoom, text search, and page-level bookmarks.',
  },
];

const libraryBenefits = [
  {
    icon: Globe,
    title: 'Cross-College Discovery',
    text: 'Explore study materials published by peers across institutions while preserving exact college and syllabus tags.',
  },
  {
    icon: Share2,
    title: 'Save Without Duplicating',
    text: 'Saving a resource adds a clean reference to your notebook, keeping the original contributor credited.',
  },
  {
    icon: Layers,
    title: 'Version History & Alerts',
    text: 'When contributors upload a newer edition, everyone who saved it receives an update notification.',
  },
];

const aiFeatures = [
  'Ask My PDF with page-cited answers (RAG)',
  'Short, detailed & unit-wise document summaries',
  'MCQs, 2/5/10-mark questions & fill-in-the-blanks',
  'Interactive revision flashcards',
  'Previous-year question paper frequency & topic insights',
];

const workflowSteps = [
  {
    step: '01',
    icon: UploadCloud,
    title: 'Organise & Upload Privately',
    description:
      'Create your academic profile, build semester folders, and upload PDFs, PPTs, DOCX, or images privately.',
  },
  {
    step: '02',
    icon: Search,
    title: 'Publish & Discover',
    description:
      'Keep notes private or share selected resources with your college, link holders, or the global academic library.',
  },
  {
    step: '03',
    icon: Sparkles,
    title: 'Revise Deeper with AI',
    description:
      'Use AI study tools to ask questions, generate quizzes, and prepare for your exams.',
  },
];

const pricingPlans = [
  {
    name: 'Free',
    price: '₹0',
    period: 'forever',
    badge: 'Core Platform',
    description:
      'Everything needed to organise personal notes and collaborate across colleges.',
    features: [
      'Personal notebook & nested folders',
      'Upload PDF, PPT, DOCX, images & TXT',
      'Built-in PDF & document viewer',
      'Publish & save from shared academic library',
      'Bookmarks, comments & version updates',
    ],
    cta: 'Start Free',
    highlighted: false,
  },
  {
    name: 'AI Student',
    price: '₹49',
    period: '/month',
    badge: 'Most Popular',
    description:
      'Configurable monthly AI credits for active exam preparation.',
    features: [
      'Everything in Free plan',
      'Ask My PDF with source page numbers',
      'Unit-wise & short PDF summaries',
      'AI MCQ & flashcard generation',
      'Monthly credit allocation',
    ],
    cta: 'Register for Launch',
    highlighted: true,
  },
  {
    name: 'AI Student Pro',
    price: '₹99',
    period: '/month',
    badge: 'For Intensive Study',
    description:
      'Higher processing limits and advanced exam preparation features.',
    features: [
      'Everything in AI Student',
      'Higher monthly AI credit allowance',
      'Previous-year paper topic & frequency intelligence',
      'Priority document indexing queue',
      'Extended storage quota',
    ],
    cta: 'Register for Launch',
    highlighted: false,
  },
];

export default function LandingPage() {
  const [health, setHealth] = useState(null);
  const [meta, setMeta] = useState(null);
  const [apiError, setApiError] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([fetchSystemHealth(), fetchPlatformMeta()])
      .then(([healthRes, metaRes]) => {
        if (!active) return;

        setHealth(healthRes.data);
        setMeta(metaRes.data);
      })
      .catch(() => {
        if (active) setApiError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-navy-50/40 to-slate-50">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-800 shadow-sm">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health?.status === 'ok'
                      ? 'bg-emerald-500'
                      : apiError
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                  }`}
                />
                {health?.status === 'ok'
                  ? `API Connected • Phase ${health.phase} Active`
                  : apiError
                    ? 'Platform Preview • API Temporarily Unavailable'
                    : 'Connecting to Phronesis...'}
              </div>

              <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-navy-950 sm:text-5xl lg:text-6xl">
                Phronesis — Your Academic World, Organised.
              </h1>

              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
                Organise lecture notes by college, department, semester, subject,
                and unit. Keep files private by default, discover useful academic
                resources, and make studying more effective with AI-powered tools.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-900"
                >
                  Create Free Student Account
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-navy-300 hover:bg-slate-50"
                >
                  Sign In
                </Link>
              </div>

              <p className="mt-5 text-xs font-medium text-slate-500">
                Our philosophy:{' '}
                <span className="font-semibold text-navy-800">
                  Knowledge with Purpose.
                </span>{' '}
                Every student can learn and contribute.
              </p>
            </div>

            {/* Platform Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
                      Platform Capabilities
                    </p>
                    <h2 className="mt-1 text-base font-bold text-slate-900">
                      Phronesis Platform
                    </h2>
                  </div>

                  <FileText className="h-5 w-5 text-navy-700" />
                </div>

                <div className="mt-4 space-y-4 text-sm">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Supported Formats
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(
                        meta?.supportedFileTypes || [
                          'pdf',
                          'ppt',
                          'pptx',
                          'doc',
                          'docx',
                          'jpg',
                          'jpeg',
                          'png',
                          'txt',
                        ]
                      ).map((ext) => (
                        <span
                          key={ext}
                          className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium uppercase text-slate-700"
                        >
                          .{ext}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Resource Visibility Levels
                    </p>

                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {(
                        meta?.visibilityLevels || [
                          'PRIVATE',
                          'COLLEGE',
                          'PUBLIC',
                          'LINK',
                        ]
                      ).map((lvl) => (
                        <div
                          key={lvl}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-navy-900"
                        >
                          {lvl}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-navy-950 p-4 text-white">
                    <p className="text-xs font-semibold uppercase tracking-wider text-navy-200">
                      Phronesis
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      An academic workspace for organised learning, resource
                      discovery, and intelligent study.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem Being Solved */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
            Why Phronesis
          </p>

          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy-950">
            Built to fix fragmented college study materials
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {problemCards.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h3 className="text-base font-bold text-slate-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Personal Notebook + Shared Library */}
      <section id="features" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2">
            <div>
              <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-800">
                Personal Notebook
              </span>

              <h2 className="mt-4 text-2xl font-bold text-navy-950">
                A structured digital binder for every semester
              </h2>

              <div className="mt-6 space-y-5">
                {notebookBenefits.map((item) => {
                  const Icon = item.icon;

                  return (
                    <div key={item.title} className="flex gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
                        <Icon className="h-5 w-5" />
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {item.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                Shared Academic Library
              </span>

              <h2 className="mt-4 text-2xl font-bold text-navy-950">
                Collaborate across colleges without losing attribution
              </h2>

              <div className="mt-6 space-y-5">
                {libraryBenefits.map((item) => {
                  const Icon = item.icon;

                  return (
                    <div key={item.title} className="flex gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                        <Icon className="h-5 w-5" />
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {item.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
            How It Works
          </p>

          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy-950">
            From private notes to collaborative mastery
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {workflowSteps.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-navy-600">
                    STEP {item.step}
                  </span>
                  <Icon className="h-5 w-5 text-navy-800" />
                </div>

                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* AI Study Assistant */}
      <section id="ai-assistant" className="bg-navy-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-navy-800 px-3 py-1 text-xs font-semibold text-navy-100">
                <Sparkles className="h-3.5 w-3.5" />
                Intelligent Learning Tools
              </div>

              <h2 className="mt-4 text-3xl font-bold tracking-tight">
                AI Study Assistant grounded in your actual PDFs
              </h2>

              <p className="mt-4 text-sm leading-relaxed text-navy-200">
                Make studying more effective with AI-assisted document
                understanding, summaries, question generation, and revision
                tools. Availability depends on the features enabled in your
                account.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-navy-800 bg-navy-900/70 p-6">
                <ul className="space-y-3.5">
                  {aiFeatures.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-3 text-sm text-navy-50"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section
        id="pricing"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
            Freemium Pricing
          </p>

          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy-950">
            Free core notebook, optional AI credits
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600">
            Explore the free platform and optional AI-powered study features.
            Subscription plans and availability will be confirmed at launch.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {pricingPlans.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-2xl border p-6 shadow-sm ${
                plan.highlighted
                  ? 'border-navy-700 bg-white ring-2 ring-navy-700/10'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">
                    {plan.name}
                  </h3>

                  <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-semibold text-navy-800">
                    {plan.badge}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-navy-950">
                    {plan.price}
                  </span>
                  <span className="text-sm text-slate-500">
                    {plan.period}
                  </span>
                </div>

                <p className="mt-3 text-sm text-slate-600">
                  {plan.description}
                </p>

                <ul className="mt-6 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-sm text-slate-700"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/register"
                className={`mt-8 block rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition ${
                  plan.highlighted
                    ? 'bg-navy-800 text-white hover:bg-navy-900'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
