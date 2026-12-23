import { redirect } from 'next/navigation';

// Google Analytics now lives under Apps & Sites. Old links and bookmarks keep working.
export default function AnalyticsPage() { redirect('/admin/apps-sites'); }
