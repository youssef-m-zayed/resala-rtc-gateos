import { getAdminSupabase } from '@/lib/supabase';
import { resolveOrganizationBySlugOrDomain, resolvePublicEvent } from '@/lib/admin-helpers';

export interface ShowcaseSpeaker {
  id: string;
  full_name: string;
  full_name_en?: string;
  title?: string | null;
  organization_name?: string | null;
  bio?: string | null;
  bio_en?: string;
  photo_url?: string | null;
  linkedin_url?: string | null;
}

export interface ShowcaseAgendaItem {
  id: string;
  title: string;
  description?: string | null;
  start_time: string;
  end_time: string;
  hall?: string | null;
  live_status: 'upcoming' | 'live' | 'completed';
  speakers?: { full_name: string; title?: string | null } | null;
}

export interface ShowcaseSponsor {
  id: string;
  name: string;
  tier: string;
  logo_url?: string | null;
  website_url?: string | null;
}

export interface ShowcaseTier {
  id: string;
  name: string;
  description?: string | null;
  description_en?: string;
  price_cents: number;
  currency: string;
  quota: number;
  sold_count: number;
}

export interface ShowcasePayload {
  organization: {
    id?: string;
    slug?: string;
    name: string;
    logo_url?: string | null;
    accent_color?: string;
  } | null;
  event: {
    id: string;
    slug?: string;
    name: string;
    event_date: string;
    event_time?: string;
    venue: string;
    capacity: number;
    accent_color?: string;
    logo_url?: string | null;
    allow_public_registration?: boolean;
    live_announcement?: string | null;
    networking_enabled?: boolean;
  } | null;
  speakers: ShowcaseSpeaker[];
  agenda: ShowcaseAgendaItem[];
  sponsors: ShowcaseSponsor[];
  tiers: ShowcaseTier[];
  waitlistActive: boolean;
}

const FALLBACK_SHOWCASE: ShowcasePayload = {
  organization: {
    slug: 'nexus-summit',
    name: 'NEXUS Global Tech Collective',
    accent_color: '#147CE5',
  },
  event: {
    id: 'demo-nexus-2026',
    slug: 'nexus-2026',
    name: 'NEXUS 2026 — AI & Product Engineering Summit',
    event_date: '2026-12-30',
    event_time: '09:30 AM',
    venue: 'Cairo International Convention Center — Hall A',
    capacity: 1200,
    accent_color: '#147CE5',
    allow_public_registration: true,
    networking_enabled: true,
  },
  speakers: [
    {
      id: 'sp-1',
      full_name: 'د. كريم منصور',
      full_name_en: 'Dr. Kareem Mansour',
      title: 'VP of Platform Architecture',
      organization_name: 'NileScale Cloud',
      bio: 'قيادي هندسي متخصص في بناء البنى الموزعة ومعالجة مئات الآلاف من الطلبات اللحظية بدون تعطل.',
      bio_en: 'Engineering leader focused on distributed cloud platforms and resilient high-concurrency event systems.',
      photo_url: '/images/speaker-1.jpg',
      linkedin_url: '/live',
    },
    {
      id: 'sp-2',
      full_name: 'نادية الشناوي',
      full_name_en: 'Nadia El-Shenawy',
      title: 'Principal AI Systems Lead',
      organization_name: 'Synthetix AI',
      bio: 'مهندسة أنظمة ذكاء اصطناعي وتعمل على تشغيل نماذج الاستدلال التفاعلية داخل بيئات الإنتاج.',
      bio_en: 'AI systems architect building real-time inference pipelines and stage Q&A intelligence.',
      photo_url: '/images/speaker-2.jpg',
      linkedin_url: '/live',
    },
    {
      id: 'sp-3',
      full_name: 'طارق الحربي',
      full_name_en: 'Tarek El-Harbi',
      title: 'Director of Product Design',
      organization_name: 'Masar Studio',
      bio: 'مصمم منتجات رقمية وأنظمة تصميم تفاعلية عربية وعالمية بمعايير عالمية.',
      bio_en: 'Product design director crafting bilingual RTL/LTR interfaces and high-precision operational workflows.',
      photo_url: '/images/speaker-3.jpg',
      linkedin_url: '/live',
    },
  ],
  agenda: [
    {
      id: 'ag-1',
      title: 'Opening Keynote: Event-Driven Systems at Scale',
      start_time: '09:30 AM',
      end_time: '10:30 AM',
      hall: 'Main Auditorium A',
      live_status: 'completed',
      speakers: { full_name: 'د. كريم منصور', title: 'VP of Platform Architecture' },
    },
    {
      id: 'ag-2',
      title: 'Designing Zero-Latency AI Gateways & Live Agents',
      start_time: '10:45 AM',
      end_time: '11:45 AM',
      hall: 'Main Auditorium A',
      live_status: 'live',
      speakers: { full_name: 'نادية الشناوي', title: 'Principal AI Systems Lead' },
    },
    {
      id: 'ag-3',
      title: 'Craft & Velocity: Arabic RTL Design Systems',
      start_time: '12:15 PM',
      end_time: '01:15 PM',
      hall: 'Design Studio B',
      live_status: 'upcoming',
      speakers: { full_name: 'طارق الحربي', title: 'Director of Product Design' },
    },
  ],
  sponsors: [
    { id: 'sn-1', name: 'NileScale Cloud', tier: 'platinum', website_url: '/exhibitor' },
    { id: 'sn-2', name: 'Synthetix AI', tier: 'gold', website_url: '/exhibitor' },
    { id: 'sn-3', name: 'Masar Engineering', tier: 'partner', website_url: '/exhibitor' },
    { id: 'sn-4', name: 'Qafila Ventures', tier: 'media', website_url: '/exhibitor' },
  ],
  tiers: [
    {
      id: 'tier-free',
      name: 'Community Explorer Pass',
      description: 'دخول الجلسات الرئيسية + بطاقة مرور رقمية QR + دليل التشبيك.',
      description_en: 'Main hall keynotes + signed digital QR pass + opt-in networking directory.',
      price_cents: 0,
      currency: 'EGP',
      quota: 600,
      sold_count: 142,
    },
    {
      id: 'tier-pro',
      name: 'Pro Engineering Pass',
      description: 'دخول جميع المسارات والورش + شهادة معتمدة بساعات CME/CPD.',
      description_en: 'Full access to all tracks & workshops + verified SHA-256 certificate with tracked hours.',
      price_cents: 45000,
      currency: 'EGP',
      quota: 400,
      sold_count: 89,
    },
    {
      id: 'tier-vip',
      name: 'Executive VIP All-Access',
      description: 'صفوف VIP الأمامية + صالة المتحدثين + أولوية الورش التطبيقية.',
      description_en: 'Front-row VIP seating + speaker lounge access + priority workshop check-in.',
      price_cents: 120000,
      currency: 'EGP',
      quota: 120,
      sold_count: 34,
    },
  ],
  waitlistActive: false,
};

async function fetchShowcaseCore(opts: {
  orgSlug?: string | null;
  eventRef?: string | null;
  host?: string | null;
}): Promise<ShowcasePayload> {
  const sb = getAdminSupabase();

  let resolvedOrgSlug = opts.orgSlug?.trim() || null;
  if (!resolvedOrgSlug && opts.host) {
    const hostOrg = await resolveOrganizationBySlugOrDomain(sb, { host: opts.host });
    if (hostOrg) resolvedOrgSlug = hostOrg.slug;
  }

  const ev = await resolvePublicEvent(sb, opts.eventRef, resolvedOrgSlug);

  const org = ev
    ? (
        await sb
          .from('organizations')
          .select('id, slug, name, logo_url, accent_color')
          .eq('id', ev.organization_id)
          .maybeSingle()
      ).data
    : resolvedOrgSlug
      ? await resolveOrganizationBySlugOrDomain(sb, { orgSlug: resolvedOrgSlug })
      : (
          await sb
            .from('organizations')
            .select('id, slug, name, logo_url, accent_color')
            .order('created_at', { ascending: true })
            .limit(1)
            .maybeSingle()
        ).data;

  if (!ev) {
    return {
      organization: org || null,
      event: null,
      speakers: [],
      agenda: [],
      sponsors: [],
      tiers: [],
      waitlistActive: false,
    };
  }

  const [{ data: speakers }, { data: agenda }, { data: sponsors }, { data: tiers }, { count: registeredCount }] =
    await Promise.all([
      sb
        .from('speakers')
        .select('id, full_name, title, organization_name, bio, photo_url, linkedin_url, status')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: true }),
      sb
        .from('agenda_items')
        .select(
          'id, speaker_id, title, description, start_time, end_time, hall, live_status, sort_order, speakers(full_name, title, organization_name, photo_url)'
        )
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true })
        .order('start_time', { ascending: true }),
      sb
        .from('sponsors')
        .select('id, name, tier, logo_url, website_url')
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true }),
      sb
        .from('ticket_tiers')
        .select('id, name, description, price_cents, currency, quota, sold_count, active')
        .eq('event_id', ev.id)
        .eq('active', true)
        .order('sort_order', { ascending: true }),
      sb.from('attendees').select('id', { count: 'exact', head: true }).eq('event_id', ev.id),
    ]);

  const waitlistActive = (registeredCount || 0) >= Math.max(1, ev.capacity || 1000);

  return {
    organization: org || null,
    event: {
      id: ev.id,
      slug: ev.slug,
      name: ev.name,
      event_date: ev.event_date,
      event_time: ev.event_time,
      venue: ev.venue,
      capacity: ev.capacity,
      accent_color: ev.accent_color || org?.accent_color || '#147CE5',
      logo_url: ev.logo_url || org?.logo_url || null,
      allow_public_registration: ev.allow_public_registration !== false,
      live_announcement: ev.live_announcement || null,
      networking_enabled: Boolean(ev.networking_enabled),
    },
    speakers: (speakers || []) as ShowcaseSpeaker[],
    agenda: (agenda || []) as unknown as ShowcaseAgendaItem[],
    sponsors: (sponsors || []) as ShowcaseSponsor[],
    tiers: (tiers || []) as ShowcaseTier[],
    waitlistActive,
  };
}

export async function loadPublicShowcaseData(opts: {
  orgSlug?: string | null;
  eventRef?: string | null;
  host?: string | null;
}): Promise<ShowcasePayload> {
  try {
    const timeoutPromise = new Promise<ShowcasePayload>((_, reject) =>
      setTimeout(() => reject(new Error('SHOWCASE_TIMEOUT')), 3500)
    );
    return await Promise.race([fetchShowcaseCore(opts), timeoutPromise]);
  } catch {
    if (opts.orgSlug) {
      return {
        organization: null,
        event: null,
        speakers: [],
        agenda: [],
        sponsors: [],
        tiers: [],
        waitlistActive: false,
      };
    }
    return FALLBACK_SHOWCASE;
  }
}
