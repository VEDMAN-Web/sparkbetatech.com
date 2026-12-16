import 'server-only';

// Reads ad and pixel numbers from the Meta Marketing API.
// All settings come from environment variables, never from the code.

const GRAPH = `${process.env.META_GRAPH_BASE || 'https://graph.facebook.com'}/${process.env.META_GRAPH_VERSION || 'v24.0'}`;
const AD_ACCOUNT = process.env.META_AD_ACCOUNT_ID || '552635416770191';
const PIXEL = process.env.META_PIXEL_ID || '1014845306738194';
const CACHE_MS = (Number(process.env.CACHE_MINUTES) || 5) * 60 * 1000;

export type SiteKey = 'video' | 'jewellery';
type Site = { key: SiteKey; name: string; host: string; match: RegExp };

// Which campaigns belong to which site, matched on the campaign name.
const SITES: Site[] = [
  { key: 'video', name: 'Video site', host: 'videos.sparkbetatech.com', match: /^SBV/i },
  { key: 'jewellery', name: 'Jewellery site', host: 'jewellery.sparkbetatech.com', match: /jewel/i }
];

const RANGES = ['today', 'yesterday', 'last_7d', 'last_14d', 'last_28d', 'this_month', 'last_month', 'maximum'];

// Lead types. Within a group the numbers overlap, so we take the biggest one, then add the groups.
const LEAD_GROUPS = [
  ['onsite_conversion.messaging_conversation_started_7d'],
  ['offsite_conversion.fb_pixel_contact', 'contact_website', 'contact_total'],
  ['offsite_conversion.fb_pixel_lead', 'lead', 'onsite_web_lead']
];

type Totals = { spend: number; impressions: number; link_clicks: number; leads: number; cost_per_lead: number | null };
type AdRow = { date: string; campaign_id: string; campaign: string; site: SiteKey; spend: number; impressions: number; link_clicks: number; leads: number };
type PixelRow = { day: string; site: SiteKey; count: number };
export type Campaign = Omit<AdRow, 'date' | 'campaign_id'> & { status: string; cost_per_lead: number | null };
export type Marketing = {
  updated_at: string; range: string;
  sites: { key: SiteKey; name: string; host: string }[];
  today: Record<SiteKey, Totals> | null;
  period: Record<SiteKey, Totals> | null;
  daily: Omit<AdRow, 'campaign_id' | 'campaign'>[];
  campaigns: Campaign[];
  web: Record<SiteKey, { visits: number | null; whatsapp_taps: number | null; form_fills: number | null }>;
  visits_daily: PixelRow[];
  errors: string[];
};

const cache = new Map<string, { at: number; data: Marketing }>();

export const marketingReady = () => !!process.env.META_ACCESS_TOKEN;

async function graph(pathname: string, params: Record<string, string>): Promise<any> {
  const url = new URL(`${GRAPH}/${pathname}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('access_token', process.env.META_ACCESS_TOKEN || '');
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(`Meta: ${body.error?.message || `Meta answered ${res.status}`}`);
  return body;
}

async function graphAll(pathname: string, params: Record<string, string>): Promise<any[]> {
  let page = await graph(pathname, params);
  const rows = [...(page.data || [])];
  for (let guard = 0; page.paging?.next && guard < 20; guard++) {
    const res = await fetch(page.paging.next, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
    page = await res.json();
    if (page.error) throw new Error(`Meta: ${page.error.message}`);
    rows.push(...(page.data || []));
  }
  return rows;
}

const siteOf = (campaignName = '') => SITES.find((s) => s.match.test(campaignName))?.key ?? null;

function leadsFrom(actions: { action_type: string; value: string }[] = []) {
  const byType: Record<string, number> = {};
  for (const a of actions) byType[a.action_type] = Number(a.value) || 0;
  return LEAD_GROUPS.reduce((sum, group) => sum + Math.max(0, ...group.map((t) => byType[t] || 0)), 0);
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const costPerLead = (spend: number, leads: number) => (leads > 0 ? round2(spend / leads) : null);

async function campaignInsights(range: string, daily: boolean): Promise<AdRow[]> {
  const rows = await graphAll(`act_${AD_ACCOUNT}/insights`, {
    level: 'campaign',
    fields: 'campaign_id,campaign_name,spend,impressions,reach,inline_link_clicks,actions',
    date_preset: range,
    limit: '500',
    ...(daily && { time_increment: '1' })
  });
  return rows.flatMap((r) => {
    const site = siteOf(r.campaign_name);
    return site ? [{
      date: r.date_start, campaign_id: r.campaign_id, campaign: r.campaign_name, site,
      spend: Number(r.spend) || 0, impressions: Number(r.impressions) || 0, link_clicks: Number(r.inline_link_clicks) || 0, leads: leadsFrom(r.actions)
    }] : [];
  });
}

async function campaignStatuses(): Promise<Record<string, string>> {
  const rows = await graphAll(`act_${AD_ACCOUNT}/campaigns`, { fields: 'id,name,effective_status', limit: '500' });
  return Object.fromEntries(rows.map((r) => [r.id, r.effective_status]));
}

// Pixel counts per day per page address, last 7 days.
async function pixelEvents(event: string): Promise<PixelRow[]> {
  const end = Math.floor(Date.now() / 1000);
  const body = await graph(`${PIXEL}/stats`, { aggregation: 'url', event, start_time: String(end - 7 * 24 * 3600), end_time: String(end) });
  const rows: PixelRow[] = [];
  for (const bucket of body.data || []) {
    const day = String(bucket.start_time || bucket.timestamp || '').slice(0, 10);
    for (const d of bucket.data || []) {
      let host = '';
      try { host = new URL(d.value).hostname; } catch { host = String(d.value || ''); }
      const site = SITES.find((s) => s.host === host);
      if (site) rows.push({ day, site: site.key, count: Number(d.count) || 0 });
    }
  }
  return rows;
}

const sumBy = <T>(rows: T[], key: keyof T) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);

const perSite = <T>(make: (s: Site) => T) => Object.fromEntries(SITES.map((s) => [s.key, make(s)])) as Record<SiteKey, T>;

const siteTotals = (rows: AdRow[]) => perSite((s): Totals => {
  const mine = rows.filter((r) => r.site === s.key);
  const spend = round2(sumBy(mine, 'spend'));
  const leads = sumBy(mine, 'leads');
  return { spend, impressions: sumBy(mine, 'impressions'), link_clicks: sumBy(mine, 'link_clicks'), leads, cost_per_lead: costPerLead(spend, leads) };
});

const settle = <T>(p: Promise<T>) => p.then((v) => ({ ok: true as const, v }), (e: Error) => ({ ok: false as const, e: e.message }));

export async function marketing(range: string): Promise<Marketing> {
  if (!RANGES.includes(range)) range = 'last_7d';
  const hit = cache.get(range);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const results = await Promise.all([
    settle(campaignInsights('today', false)),
    settle(campaignInsights(range, true)),
    settle(campaignStatuses()),
    settle(pixelEvents('PageView')),
    settle(pixelEvents('Contact')),
    settle(pixelEvents('Lead'))
  ] as const);
  const [today, daily, statuses, visits, contacts, forms] = results;
  const errors = results.flatMap((x) => (x.ok ? [] : [x.e]));
  if (!today.ok && !daily.ok) throw new Error(errors[0]);

  const dailyRows = daily.ok ? daily.v : [];

  // One row per campaign for the chosen period.
  const byCampaign = new Map<string, Campaign>();
  for (const r of dailyRows) {
    const c = byCampaign.get(r.campaign_id) ?? { campaign: r.campaign, site: r.site, status: (statuses.ok && statuses.v[r.campaign_id]) || '', spend: 0, impressions: 0, link_clicks: 0, leads: 0, cost_per_lead: null };
    c.spend += r.spend; c.impressions += r.impressions; c.link_clicks += r.link_clicks; c.leads += r.leads;
    byCampaign.set(r.campaign_id, c);
  }
  const campaigns = [...byCampaign.values()]
    .map((c) => ({ ...c, spend: round2(c.spend), cost_per_lead: costPerLead(c.spend, c.leads) }))
    .sort((a, b) => b.spend - a.spend);

  const count = (r: typeof visits, key: SiteKey) => (r.ok ? sumBy(r.v.filter((x) => x.site === key), 'count') : null);
  const data: Marketing = {
    updated_at: new Date().toISOString(),
    range,
    sites: SITES.map(({ key, name, host }) => ({ key, name, host })),
    today: today.ok ? siteTotals(today.v) : null,
    period: daily.ok ? siteTotals(dailyRows) : null,
    daily: dailyRows.map(({ campaign_id, campaign, ...r }) => r),
    campaigns,
    web: perSite((s) => ({ visits: count(visits, s.key), whatsapp_taps: count(contacts, s.key), form_fills: count(forms, s.key) })),
    visits_daily: visits.ok ? visits.v : [],
    errors
  };
  cache.set(range, { at: Date.now(), data });
  return data;
}
