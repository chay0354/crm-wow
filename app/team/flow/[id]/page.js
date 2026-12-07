import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pipelineById } from '../../../../lib/pipelines.js';
import { roleByN } from '../../../../lib/roles.js';
import { aiConfig } from '../../../../lib/openai.js';
import FlowRunner from '../../../components/FlowRunner.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function generateMetadata({ params }) {
  const flow = pipelineById((await params).id);
  return { title: flow ? `${flow.name} – Wowindow` : 'תהליך – Wowindow' };
}

export default async function FlowPage({ params }) {
  const flow = pipelineById((await params).id);
  if (!flow) notFound();
  const steps = flow.steps.map((n) => roleByN(n)).map(({ n, id, name, does }) => ({ n, id, name, does }));
  return (
    <main className="wrap narrow">
      <nav className="crumbs" aria-label="מיקום"><Link href="/team">הסוכנים</Link><span aria-hidden="true">›</span><span>תהליכים</span></nav>
      <header className="header">
        <div>
          <h1>{flow.name}</h1>
          <p className="lead">{flow.blurb} כל סוכן מקבל את מה שהקודמים הכינו. בסוף תקבל את כל הצעדים, וכל מה שדורש אישור מסומן.</p>
        </div>
      </header>
      <FlowRunner flow={flow} steps={steps} aiReady={Boolean(aiConfig().key)} />
    </main>
  );
}
