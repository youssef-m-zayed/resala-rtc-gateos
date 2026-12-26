import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { hashApiKey } from '@/lib/crypto';
import { logAudit } from '@/lib/realtime';

export interface BootstrappedCredential {
  role: string;
  roleLabel: string;
  fullName: string;
  email: string;
  password: string;
  portalPath: string;
}

/**
 * Deep module: provisions a ready-to-test, interconnected starter crew, sponsors,
 * exhibitor login, speakers, agenda slots, ops tasks, budget items, and tiers
 * inside an organization's active event without overwriting existing data.
 */
export async function bootstrapConnectedEventWorkspace(params: {
  sb: SupabaseClient;
  organizationId: string;
  orgSlug: string;
  eventId: string;
  founderName: string;
}): Promise<{
  createdCount: number;
  credentials: BootstrappedCredential[];
  speakerLinks: Array<{ fullName: string; token: string }>;
}> {
  const { sb, organizationId, orgSlug, eventId, founderName } = params;
  const safeSlug = orgSlug.replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'org';
  const defaultPass = `Gate@${crypto.randomInt(1000, 9999)}`;
  const creds: BootstrappedCredential[] = [];
  const speakerLinks: Array<{ fullName: string; token: string }> = [];
  let createdCount = 0;

  // 1. Starter Sponsors (if none)
  const { data: existingSponsors } = await sb
    .from('sponsors')
    .select('id, name, tier')
    .eq('event_id', eventId);

  let sponsorId = existingSponsors?.[0]?.id || '';
  if (!existingSponsors || existingSponsors.length === 0) {
    const { data: insertedSponsors } = await sb
      .from('sponsors')
      .insert([
        {
          organization_id: organizationId,
          event_id: eventId,
          name: 'NileScale Cloud',
          tier: 'platinum',
          website_url: '/exhibitor',
          sort_order: 0,
        },
        {
          organization_id: organizationId,
          event_id: eventId,
          name: 'Masar Tech Partners',
          tier: 'gold',
          website_url: '/exhibitor',
          sort_order: 1,
        },
      ])
      .select('id, name, tier');
    sponsorId = insertedSponsors?.[0]?.id || '';
    createdCount += insertedSponsors?.length || 0;
  }

  // 2. Interconnected Team Accounts (Gate Staff + Ops Lead + PR + Sponsor Exhibitor)
  const seedMembers: Array<{
    fullName: string;
    email: string;
    role: 'gate_staff' | 'logistics_lead' | 'pr_coordinator' | 'exhibitor';
    roleLabel: string;
    committee: string;
    zone: string;
    portalPath: string;
    sponsorId?: string;
  }> = [
    {
      fullName: 'أحمد سعيد (مسؤول البوابة)',
      email: `gate.${safeSlug}@gateos.demo`,
      role: 'gate_staff',
      roleLabel: 'منظم البوابات (/gate)',
      committee: 'البوابات والاستقبال',
      zone: 'البوابة الرئيسية',
      portalPath: '/gate',
    },
    {
      fullName: 'مريم طارق (قائدة العمليات)',
      email: `ops.${safeSlug}@gateos.demo`,
      role: 'logistics_lead',
      roleLabel: 'عمليات ولوجستيات (/staff)',
      committee: 'غرفة العمليات',
      zone: 'قاعة المسرح الرئيسية',
      portalPath: '/staff',
    },
    {
      fullName: 'كريم عادل (منسق PR)',
      email: `pr.${safeSlug}@gateos.demo`,
      role: 'pr_coordinator',
      roleLabel: 'علاقات عامة (/staff)',
      committee: 'المتحدثين والـ PR',
      zone: 'صالة المتحدثين VIP',
      portalPath: '/staff',
    },
  ];

  if (sponsorId) {
    seedMembers.push({
      fullName: 'عارض جناح NileScale',
      email: `booth.${safeSlug}@gateos.demo`,
      role: 'exhibitor',
      roleLabel: 'راعي / عارض (/exhibitor)',
      committee: 'المعرض والرعاة',
      zone: 'Booth A1 — NileScale',
      portalPath: '/exhibitor',
      sponsorId,
    });
  }

  const memberIdsByEmail = new Map<string, string>();
  for (const m of seedMembers) {
    const { data: savedMem } = await sb
      .from('organization_members')
      .upsert(
        {
          organization_id: organizationId,
          user_id: crypto.randomUUID(),
          email: m.email,
          full_name: m.fullName,
          role: m.role,
          committee: m.committee,
          assigned_zone: m.zone,
          shift_start: '09:00',
          shift_end: '17:00',
          sponsor_id: m.sponsorId || null,
          access_pin_hash: hashApiKey(defaultPass),
        },
        { onConflict: 'organization_id,email' }
      )
      .select('id, email')
      .single();

    if (savedMem) {
      memberIdsByEmail.set(savedMem.email, savedMem.id);
      creds.push({
        role: m.role,
        roleLabel: m.roleLabel,
        fullName: m.fullName,
        email: m.email,
        password: defaultPass,
        portalPath: m.portalPath,
      });
      createdCount += 1;
    }
  }

  // 3. Starter Speakers & Agenda (if none)
  const { data: existingSpeakers } = await sb
    .from('speakers')
    .select('id, full_name, self_service_token')
    .eq('event_id', eventId);

  if (!existingSpeakers || existingSpeakers.length === 0) {
    const t1 = crypto.randomBytes(12).toString('hex');
    const t2 = crypto.randomBytes(12).toString('hex');
    const { data: spRows } = await sb
      .from('speakers')
      .insert([
        {
          organization_id: organizationId,
          event_id: eventId,
          full_name: 'د. كريم منصور',
          title: 'VP of Engineering',
          organization_name: 'NileScale Cloud',
          bio: 'خبير الأنظمة الموزعة وتشغيل المنصات السحابية عالية الكثافة.',
          photo_url: '/images/speaker-1.jpg',
          assigned_pr_name: 'كريم عادل',
          status: 'confirmed',
          self_service_token: t1,
        },
        {
          organization_id: organizationId,
          event_id: eventId,
          full_name: 'م. نادية الشناوي',
          title: 'AI Systems Lead',
          organization_name: 'Synthetix AI',
          bio: 'قائدة هندسة منتجات الذكاء الاصطناعي التفاعلي.',
          photo_url: '/images/speaker-2.jpg',
          assigned_pr_name: 'كريم عادل',
          status: 'slides_received',
          slides_url: 'https://gateos-platform.vercel.app',
          self_service_token: t2,
        },
      ])
      .select('id, full_name, self_service_token');

    for (const s of spRows || []) {
      speakerLinks.push({ fullName: s.full_name, token: s.self_service_token });
    }
    createdCount += spRows?.length || 0;

    if (spRows && spRows.length > 0) {
      await sb.from('agenda_items').insert([
        {
          organization_id: organizationId,
          event_id: eventId,
          speaker_id: spRows[0].id,
          title: 'الافتتاح: هندسة الفعاليات واسعة النطاق',
          start_time: '10:00 AM',
          end_time: '10:45 AM',
          hall: 'القاعة الرئيسية A',
          live_status: 'live',
          sort_order: 0,
        },
        {
          organization_id: organizationId,
          event_id: eventId,
          speaker_id: spRows[1]?.id || spRows[0].id,
          title: 'جلسة تطبيقية: الأنظمة الذكية في الميدان',
          start_time: '11:00 AM',
          end_time: '12:00 PM',
          hall: 'قاعة الورش B',
          live_status: 'upcoming',
          sort_order: 1,
        },
      ]);
    }
  } else {
    for (const s of existingSpeakers) {
      speakerLinks.push({ fullName: s.full_name, token: s.self_service_token });
    }
  }

  // 4. Ops Tasks + Budget Items (if none)
  const { count: taskCount } = await sb
    .from('event_tasks')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', eventId);

  if (!taskCount || taskCount === 0) {
    const opsOwnerId = memberIdsByEmail.get(`ops.${safeSlug}@gateos.demo`) || null;
    const gateOwnerId = memberIdsByEmail.get(`gate.${safeSlug}@gateos.demo`) || null;
    await sb.from('event_tasks').insert([
      {
        organization_id: organizationId,
        event_id: eventId,
        committee: 'غرفة العمليات',
        title: 'مراجعة أجهزة الصوت وشاشة العرض قبل الافتتاح',
        owner_member_id: opsOwnerId,
        owner_name: 'مريم طارق',
        priority: 'high',
        status: 'in_progress',
      },
      {
        organization_id: organizationId,
        event_id: eventId,
        committee: 'البوابات والاستقبال',
        title: 'تشغيل 3 موبايلات مسح على البوابة الرئيسية وتجربة Offline Sync',
        owner_member_id: gateOwnerId,
        owner_name: 'أحمد سعيد',
        priority: 'urgent',
        status: 'todo',
      },
    ]);
    createdCount += 2;
  }

  const { count: budgetCount } = await sb
    .from('budget_items')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', eventId);

  if (!budgetCount || budgetCount === 0) {
    await sb.from('budget_items').insert([
      {
        organization_id: organizationId,
        event_id: eventId,
        category: 'تجهيزات وصوتيات',
        item_name: 'نظام الصوت والشاشات LED',
        vendor_name: 'AudioPro Egypt',
        planned_amount: 18000,
        actual_amount: 16500,
        status: 'paid',
      },
      {
        organization_id: organizationId,
        event_id: eventId,
        category: 'ضيافة ومطبوعات',
        item_name: 'بادجات المنظمين ولافتات الرعاة',
        vendor_name: 'PrintHub',
        planned_amount: 6000,
        actual_amount: 5400,
        status: 'approved',
      },
    ]);
    createdCount += 2;
  }

  // 5. VIP Paid Tier + Promo Code (if only 1 free tier exists)
  const { data: tiers } = await sb.from('ticket_tiers').select('id').eq('event_id', eventId);
  if ((tiers?.length || 0) <= 1) {
    await sb.from('ticket_tiers').insert({
      organization_id: organizationId,
      event_id: eventId,
      name: 'تذكرة VIP والورش التطبيقية',
      description: 'دخول المسار الرئيسي + الورش + صالة الرعاة والشهادة الموثقة',
      price_cents: 35000,
      currency: 'EGP',
      quota: 150,
      active: true,
      sort_order: 1,
    });
    await sb.from('promo_codes').upsert(
      {
        organization_id: organizationId,
        event_id: eventId,
        code: 'WELCOME25',
        discount_type: 'percent',
        discount_value: 25,
        max_uses: 100,
        active: true,
      },
      { onConflict: 'event_id,code' }
    );
    createdCount += 2;
  }

  await logAudit({
    organizationId,
    eventId,
    actorRole: 'super_admin',
    action: 'workspace.bootstrapped',
    detail: `${founderName} bootstrapped full crew, sponsors, speakers & ops workspace (${createdCount} items)`,
  });

  return { createdCount, credentials: creds, speakerLinks };
}
