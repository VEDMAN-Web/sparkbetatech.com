import type { Tone, Link } from './fields';

export type Seo = {
  title: string;            // <title>, aim for 50 to 60 characters
  description: string;      // aim for 120 to 155 characters
  image?: string;           // share picture, empty = made automatically
  noindex?: boolean;
  canonical?: string;       // only when the main copy lives at another address
  keyword?: string;         // the one search this page is written for (planning only, never printed)
};

export type Section = { id: string; type: string; hidden?: boolean; data: Record<string, any> };

// collection: pages
export type Page = {
  _id?: string;
  path: string;             // "/" or "/services/ai-agents", no slash at the end
  name: string;             // shown in the admin and in breadcrumbs
  kind: 'home' | 'service' | 'industry' | 'company' | 'page';
  status: 'published' | 'draft';
  sections: Section[];
  seo: Seo;
  createdAt: Date; updatedAt: Date; updatedBy?: string;
};

// collection: posts
export type Post = {
  _id?: string;
  slug: string; title: string; excerpt: string;
  category: string; tone: Tone; icon: string;
  cover?: string; coverAlt?: string;
  takeaways: string[];      // the "In short" box
  html: string;             // cleaned on save
  author: string;           // authors.slug
  service?: string;         // path of the service page it supports
  status: 'published' | 'draft' | 'scheduled';
  publishedAt: Date | null;
  seo: Seo; createdAt: Date; updatedAt: Date; updatedBy?: string;
};

// shared lists, each its own collection, sorted by order
export type Service = { _id?: string; slug: string; name: string; text: string; path: string; tone: Tone; icon: string; scene: string; order: number; hidden?: boolean };
export type Project = { _id?: string; slug: string; name: string; text: string; url: string; image: string; phoneImage?: string; tone: Tone; need: string; built: string; tags: string[]; order: number; hidden?: boolean };
export type Testimonial = { _id?: string; quote: string; who: string; what: string; stars: number; tone: Tone; order: number; hidden?: boolean };
export type Technology = { _id?: string; name: string; logo?: string; colour: string; order: number; hidden?: boolean }; // logo = SVG path data in a 24 box
export type Author = { _id?: string; slug: string; name: string; role: string; bio: string; image?: string; links: string[] };

// collection: jobs. hidden = closed for applications
export type Job = {
  _id?: string; slug: string; title: string; department: string; kind: 'full' | 'part' | 'intern' | 'contract'; place: 'office' | 'hybrid' | 'remote';
  city: string; experience: string; openings: number; salary: string; closes: string; // "2027-01-31", or empty
  text: string; duties: string[]; needs: string[]; plus: string[]; tone: Tone; icon: string; order: number; hidden?: boolean; createdAt?: Date; updatedAt?: Date;
};

// collection: applications, the CV itself is a private file in UPLOAD_DIR/cv
export type Application = {
  _id?: string; job: string; jobTitle: string; name: string; email: string; phone: string; city: string; level: string; link: string; message: string;
  cv: { file: string; name: string; bytes: number }; status: 'new' | 'shortlisted' | 'interview' | 'hired' | 'rejected' | 'spam'; notes: { text: string; by: string; at: Date }[]; createdAt: Date;
};

// collection: visits, one for each page opened. "who" is a code that cannot be turned back into a person.
export type Visit = { at: Date; day: string; who: string; path: string; from?: string; device: 'Phone' | 'Computer' | 'Tablet'; country?: string };

// collection: settings, one document with _id "site"
export type Settings = {
  _id: 'site';
  brand: { name: string; legalName: string; tagline: string; footerText: string; founded?: string };
  contact: { phone: string; whatsapp: string; email: string; careersEmail: string; address: { street: string; city: string; region: string; postcode: string; country: string }; hours: string; footerHours: string; mapUrl?: string; lat?: number; lng?: number };
  nav: Link[];              // beside the Services menu, which is built from the services list
  navButton: Link;
  footer: { title: string; links: Link[] }[];
  social: Link[];
  seo: { titleSuffix: string; defaultDescription: string; shareImage?: string; googleVerify?: string; bingVerify?: string };
  tracking: { ga4?: string; metaPixel?: string; clarity?: string };
  updatedAt: Date;
};

// collection: redirects
export type Redirect = { _id?: string; from: string; to: string; code: 301 | 302 | 410; note?: string; hits?: number; updatedAt: Date };

// collection: leads
export type Lead = {
  _id?: string; name: string; email: string; phone?: string; company?: string; need?: string; message?: string;
  page: string; referrer?: string; utm?: Record<string, string>;
  status: 'new' | 'contacted' | 'won' | 'lost' | 'spam'; notes: { text: string; by: string; at: Date }[]; createdAt: Date;
};

// collection: media, files live in UPLOAD_DIR and are served from /media/<file>
export type Media = { _id?: string; file: string; name: string; alt: string; width: number; height: number; bytes: number; type: string; createdAt: Date; by?: string };

// collection: revisions, one per save, last 30 kept for each document
export type Revision = { _id?: string; of: string; ref: string; data: unknown; by: string; at: Date };
