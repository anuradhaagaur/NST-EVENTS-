'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dayjs from 'dayjs';
import isBetween from 'dayjs/plugin/isBetween';
import relativeTime from 'dayjs/plugin/relativeTime';
import {
  ArrowRight,
  Calendar,
  Compass,
  MapPin,
  QrCode,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { useCurrentUser } from '../../../../hooks/useCurrentUser';
import { useMyRegistrations } from '../../../../hooks/useMyRegistrations';
import { useDashboardSummary } from '../../../../hooks/useDashboardSummary';
import { useEvents } from '../../../../hooks/useEvents';
import { Skeleton } from '../../../../components/ui/Skeleton';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { EventPixelEmblem, PixelStepDivider } from '../../../../components/nst/PixelArt';
import { CAMPUS_CLUBS, CAMPUS_EVENTS } from '../../../../components/nst/data';

dayjs.extend(isBetween);
dayjs.extend(relativeTime);

export default function StudentHomePage() {
  const router = useRouter();
  const { data: user, isLoading: isUserLoading, isError: isUserError, refetch: refetchUser } = useCurrentUser();
  const { data: registrations, isLoading: isRegLoading, isError: isRegError, refetch: refetchReg } = useMyRegistrations();
  const { data: summary, isLoading: isSummaryLoading, isError: isSummaryError, refetch: refetchSummary } = useDashboardSummary();
  const { data: eventsResponse, isLoading: isEventsLoading, isError: isEventsError, refetch: refetchEvents } = useEvents({ limit: 6 });

  if (isUserLoading || isRegLoading || isSummaryLoading) {
    return (
      <div className="nst-pixel-theme min-h-screen w-full bg-[#0b1f4b] p-6 sm:p-10">
        <div className="max-w-[1280px] mx-auto space-y-6">
          <Skeleton className="h-24 w-72 bg-[#112a60] rounded-none" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Skeleton className="h-28 bg-[#112a60] rounded-none" />
            <Skeleton className="h-28 bg-[#112a60] rounded-none" />
            <Skeleton className="h-28 bg-[#112a60] rounded-none" />
            <Skeleton className="h-28 bg-[#112a60] rounded-none" />
          </div>
          <Skeleton className="h-80 w-full bg-[#112a60] rounded-none" />
        </div>
      </div>
    );
  }

  if (isUserError || isRegError || isSummaryError) {
    return (
      <div className="nst-pixel-theme min-h-screen w-full bg-[#0b1f4b] p-8 flex items-center justify-center">
        <div className="max-w-lg w-full bg-[#112a60] border-2 border-[#6ad5e7] pixel-cut-diag p-8">
          <ErrorState
            title="Could not load your home page"
            message="We could not retrieve your latest schedule and statistics."
            action={
              <button
                className="font-pixel-hud text-xs px-6 py-3 bg-[#a8e27c] text-[#0b1f4b] border-2 border-[#061431] pixel-shadow cursor-pointer"
                onClick={() => {
                  refetchUser();
                  refetchReg();
                  refetchSummary();
                }}
              >
                Retry
              </button>
            }
          />
        </div>
      </div>
    );
  }

  const hour = dayjs().hour();
  const greetingTime = hour < 12 ? 'GOOD MORNING' : hour < 17 ? 'GOOD AFTERNOON' : 'GOOD EVENING';
  const rawFirstName = user?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'BUILDER';
  const firstNameUpper = rawFirstName.toUpperCase();

  const now = dayjs();
  const liveRegistrations = (registrations || []).filter((reg) => {
    if (reg.registrationStatus !== 'REGISTERED') return false;
    if (!reg.event?.startTime || !reg.event?.endTime) return false;
    try {
      const startTime = dayjs(reg.event.startTime);
      const endTime = dayjs(reg.event.endTime);
      return now.isBetween(startTime.subtract(15, 'minute'), endTime, null, '[]');
    } catch {
      return false;
    }
  });

  const activeEventReg = liveRegistrations[0] || null;
  const upcomingRegistrations = (registrations || [])
    .filter((reg) => {
      if (reg.registrationStatus !== 'REGISTERED' && reg.registrationStatus !== 'WAITLISTED') return false;
      if (activeEventReg && reg.id === activeEventReg.id) return false;
      if (!reg.event?.endTime) return false;
      return dayjs(reg.event.endTime).isAfter(now);
    })
    .sort((a, b) => dayjs(a.event?.startTime).valueOf() - dayjs(b.event?.startTime).valueOf());

  const nextEventReg = upcomingRegistrations[0] || null;
  const backendEvents = eventsResponse?.data || [];

  const posterEvents =
    backendEvents.length > 0
      ? backendEvents.slice(0, 6).map((evt, idx) => ({
          id: evt.id,
          title: evt.title,
          club: CAMPUS_EVENTS[idx % CAMPUS_EVENTS.length].club,
          category: (evt.eventType || 'HACKATHON').toUpperCase(),
          dateLabel: evt.startTime ? dayjs(evt.startTime).format('DD MMM').toUpperCase() : 'SOON',
          venue: evt.locationName || 'Main Campus',
          xp: CAMPUS_EVENTS[idx % CAMPUS_EVENTS.length].xpReward,
          description: evt.description || 'Verified campus session hosted at NST Pune.',
        }))
      : CAMPUS_EVENTS.slice(0, 6).map((evt) => ({
          id: evt.id,
          title: evt.title,
          club: evt.club,
          category: evt.category,
          dateLabel: evt.dateLabel,
          venue: evt.venue,
          xp: evt.xpReward,
          description: evt.tagline,
        }));

  const stats = [
    { label: 'Verified XP', value: summary?.totalPoints ?? 0, accent: '#a8e27c', icon: Sparkles },
    { label: 'Events Attended', value: summary?.eventsAttendedCount ?? 0, accent: '#6ad5e7', icon: Calendar },
    { label: 'My Clubs', value: summary?.my_clubs?.length ?? 1, accent: '#d9a520', icon: Users },
    { label: 'Active Passes', value: (registrations || []).length, accent: '#f4f6d2', icon: QrCode },
  ];

  return (
    <div className="nst-pixel-theme min-h-screen w-full overflow-x-clip">
      {/* ================================================================
          MIDNIGHT SKY HERO GREETING
          ================================================================ */}
      <section className="nst-hero-sky relative pt-10 pb-14 nst-dots-dark border-b-2 border-[#061431]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#061431]/70 border-2 border-[#6ad5e7]/50 font-pixel-hud text-[10px] text-[#f4f6d2] mb-4">
                <span className="w-2 h-2 bg-[#a8e27c] animate-nst-pulse" />
                {greetingTime} · STUDENT HUB
              </div>
              <h1 className="font-pixel-display text-6xl sm:text-7xl lg:text-8xl leading-[0.86] text-[#f4f0e1] drop-shadow-[0_4px_0_#061431]">
                {firstNameUpper}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#f4f0e1]/85 max-w-xl">
                {user?.academic_profile?.batch?.program?.name || 'B.Tech Computer Science & AI'} ·{' '}
                Your personal command deck for events, passes, clubs, and verified attendance.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/student/campus/discover"
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#a8e27c] hover:bg-[#bce998] text-[#0b1f4b] border-2 border-[#061431] font-pixel-hud text-[11px] pixel-shadow"
              >
                <Compass className="w-4 h-4" /> Discover Events
              </Link>
              <Link
                href="/student/events"
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#061431]/80 hover:bg-[#061431] text-[#f4f0e1] border-2 border-[#6ad5e7]/60 font-pixel-hud text-[11px] pixel-shadow"
              >
                <QrCode className="w-4 h-4" /> My Passes
              </Link>
            </div>
          </div>

          {/* Stat Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map(({ label, value, accent, icon: Icon }) => (
              <div key={label} className="pixel-drop-sm">
                <div className="p-[2px] bg-[#2b4c8a] pixel-cut-sm h-full">
                  <div className="bg-[#061431]/90 p-5 pixel-cut-sm backdrop-blur-sm h-full">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-pixel-hud text-[9px] text-[#a7b6d6]">{label}</span>
                      <Icon className="w-4 h-4" style={{ color: accent }} />
                    </div>
                    <div className="font-pixel-display text-4xl sm:text-5xl leading-none" style={{ color: accent }}>
                      {value}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PixelStepDivider from="#0b1f4b" to="#f4f0e1" />

      {/* ================================================================
          WARM PARCHMENT: NEXT PASS & QUICK ACTIONS
          ================================================================ */}
      <section className="bg-[#f4f0e1] text-[#0b1f4b] nst-dots-paper py-12 sm:py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Active / Next Event Pass Card */}
            <div className="lg:col-span-7 pixel-drop-md">
              <div className="p-[2px] bg-[#061431] pixel-cut-diag h-full">
                <div className="bg-[#0b1f4b] text-[#f4f0e1] p-6 sm:p-7 pixel-cut-diag h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="font-pixel-hud text-[10px] text-[#a8e27c] flex items-center gap-2">
                    <span className="w-2 h-2 bg-[#a8e27c] animate-nst-pulse" />
                    {activeEventReg ? 'LIVE CHECK-IN OPEN' : nextEventReg ? 'UPCOMING PASS' : 'YOUR SCHEDULE'}
                  </span>
                  <span className="font-pixel-hud text-[9px] text-[#6ad5e7]">
                    {activeEventReg || nextEventReg ? 'TOTP READY' : 'EMPTY'}
                  </span>
                </div>

                {activeEventReg || nextEventReg ? (
                  <>
                    <h2 className="font-pixel-display text-4xl sm:text-5xl leading-none text-[#f4f0e1]">
                      {(activeEventReg || nextEventReg)?.event?.title || 'Campus Event'}
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-4 text-xs font-mono text-[#a7b6d6]">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#a8e27c]" />
                        {(activeEventReg || nextEventReg)?.event?.locationName || 'Main Campus'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#6ad5e7]" />
                        {dayjs((activeEventReg || nextEventReg)?.event?.startTime).format('DD MMM · hh:mm A')}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <h2 className="font-pixel-display text-4xl sm:text-5xl leading-none text-[#f4f0e1]">
                      No Active Passes Yet
                    </h2>
                    <p className="mt-3 text-sm text-[#a7b6d6] max-w-md leading-relaxed">
                      Pick an upcoming hackathon, workshop, or sprint below to reserve your seat and unlock QR check-in.
                    </p>
                  </>
                )}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      activeEventReg || nextEventReg
                        ? `/student/events/${(activeEventReg || nextEventReg)?.eventId}`
                        : '/student/campus/discover'
                    )
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#a8e27c] hover:bg-[#bce998] text-[#0b1f4b] border-2 border-[#061431] font-pixel-hud text-[10px] cursor-pointer"
                >
                  {activeEventReg ? 'Open Check-In Pass' : nextEventReg ? 'View Event Pass' : 'Browse Events'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
                </div>
              </div>
            </div>

            {/* Quick Navigation Dock */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              {[
                { label: 'Clubs', sub: `${CAMPUS_CLUBS.length} Active`, href: '/student/campus/clubs', icon: Users, color: '#1c61a1' },
                { label: 'Projects', sub: 'Showcase', href: '/projects', icon: Compass, color: '#0b1f4b' },
                { label: 'Directory', sub: 'Builders', href: '/students', icon: Trophy, color: '#1c61a1' },
                { label: 'Main Site', sub: 'Overview', href: '/', icon: Sparkles, color: '#0b1f4b' },
              ].map(({ label, sub, href, icon: Icon, color }) => (
                <div key={label} className="pixel-drop-paper">
                  <Link
                    href={href}
                    className="block p-[2px] bg-[#cbbf9f] hover:bg-[#0b1f4b] pixel-cut-sm h-full transition-colors"
                  >
                    <div className="bg-[#ebe5d0] hover:bg-[#f4f0e1] p-5 pixel-cut-sm h-full flex flex-col justify-between transition-colors">
                      <Icon className="w-5 h-5" style={{ color }} />
                      <div className="mt-4">
                        <div className="font-pixel-display text-3xl leading-none text-[#0b1f4b]">{label}</div>
                        <div className="font-pixel-hud text-[9px] text-[#4a5d80] mt-1">{sub}</div>
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <PixelStepDivider from="#f4f0e1" to="#0b1f4b" flip />

      {/* ================================================================
          DEEP NIGHT: UPCOMING CAMPUS POSTER WALL
          ================================================================ */}
      <section className="bg-[#0b1f4b] text-[#f4f0e1] nst-dots-dark py-14 sm:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <div className="font-pixel-hud text-[10px] text-[#6ad5e7] mb-2">
                Live Campus Feed
              </div>
              <h2 className="font-pixel-display text-5xl sm:text-6xl leading-[0.9] text-[#f4f0e1]">
                Upcoming Events
              </h2>
            </div>
            <button
              type="button"
              onClick={() => router.push('/student/campus/discover')}
              className="inline-flex items-center gap-1.5 font-pixel-hud text-[10px] text-[#a8e27c] hover:text-[#f4f0e1] cursor-pointer"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {isEventsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <Skeleton className="h-60 bg-[#112a60] rounded-none" />
              <Skeleton className="h-60 bg-[#112a60] rounded-none" />
              <Skeleton className="h-60 bg-[#112a60] rounded-none" />
            </div>
          ) : isEventsError ? (
            <div className="bg-[#112a60] border-2 border-[#2b4c8a] p-6 pixel-cut-sm text-center">
              <p className="text-sm text-[#a7b6d6] mb-4">Unable to fetch live events right now.</p>
              <button
                type="button"
                onClick={() => refetchEvents()}
                className="font-pixel-hud text-[10px] px-5 py-2.5 bg-[#a8e27c] text-[#0b1f4b] border-2 border-[#061431] cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {posterEvents.map((ev, idx) => (
                <div key={ev.id} className="pixel-drop-md h-full">
                  <button
                    type="button"
                    onClick={() => router.push(`/student/events/${ev.id}`)}
                    className="group text-left w-full h-full p-[2px] bg-[#2b4c8a] hover:bg-[#6ad5e7] pixel-cut-diag cursor-pointer transition-colors block"
                  >
                    <div className="bg-[#112a60] group-hover:bg-[#163675] p-6 pixel-cut-diag h-full flex flex-col justify-between transition-colors">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <span className="font-pixel-hud text-[9px] px-2 py-1 bg-[#061431] text-[#6ad5e7]">
                            {ev.dateLabel}
                          </span>
                          <span className="font-pixel-hud text-[9px] text-[#a8e27c]">
                            +{ev.xp} XP
                          </span>
                        </div>

                        <div
                          className="mb-4 w-fit animate-nst-bob"
                          style={{ '--dur': `${5.2 + (idx % 3) * 0.7}s`, '--delay': `-${idx * 0.5}s` } as React.CSSProperties}
                        >
                          <EventPixelEmblem kind={ev.category} />
                        </div>

                        <h3 className="font-pixel-display text-3xl leading-[0.95] text-[#f4f0e1] group-hover:text-[#a8e27c] transition-colors">
                          {ev.title}
                        </h3>
                        <div className="font-pixel-hud text-[9px] text-[#6ad5e7] mt-2">
                          {ev.club}
                        </div>
                        <p className="mt-3 text-xs sm:text-sm text-[#a7b6d6] leading-relaxed line-clamp-2">
                          {ev.description}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#2b4c8a]/70 flex items-center justify-between font-pixel-hud text-[9px] text-[#a7b6d6]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#a8e27c]" />
                          {ev.venue}
                        </span>
                        <span className="text-[#f4f0e1] group-hover:text-[#a8e27c] flex items-center gap-1">
                          OPEN <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
