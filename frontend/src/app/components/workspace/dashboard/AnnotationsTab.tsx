import type { DashboardInsight, InsightSentiment } from './types';

function badgeStyle(sentiment: InsightSentiment): string {
  if (sentiment === 'positive') return 'bg-[#2E5D7C] text-white';
  if (sentiment === 'negative') return 'bg-[#EF443A] text-white';
  return 'bg-[#E5E7EB] text-[#374151]';
}

interface InsightsPreviewStripProps {
  insights: DashboardInsight[];
}

export function InsightsPreviewStrip({ insights }: InsightsPreviewStripProps) {
  return (
    <div className="space-y-3">
      {insights.map((insight, index) => (
        <div key={insight.id} className="flex items-center gap-3.5">
          <span
            className={`w-[26px] h-[26px] rounded-full flex items-center justify-center text-[12px] font-semibold flex-shrink-0 ${badgeStyle(
              insight.sentiment
            )}`}
          >
            {index + 1}
          </span>
          <span className="text-[12.5px] text-[#2F536E] leading-snug">
            {insight.text || 'Enter an insight on the Annotations tab.'}
          </span>
        </div>
      ))}
    </div>
  );
}

interface AnnotationsTabProps {
  insights: DashboardInsight[];
  onChange: (next: DashboardInsight[]) => void;
}

export function AnnotationsTab({ insights, onChange }: AnnotationsTabProps) {
  const updateInsight = (id: number, patch: Partial<DashboardInsight>) => {
    onChange(insights.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  return (
    <div className="flex-1 flex flex-col bg-white overflow-y-auto">
      {/* Intro Line */}
      <div className="px-7 py-6 border-b border-[#E5E7EB]">
        <p className="text-[14px] text-[#2F536E]">
          Enter your insights here to have them appear on the prescriptive dashboard.
        </p>
      </div>

      {/* Insight Editors */}
      <div className="px-10 py-6 space-y-6 flex-1">
        {insights.map((insight, index) => (
          <div key={insight.id}>
            <label className="block text-[11px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
              Enter Insight {index + 1}
            </label>
            <input
              type="text"
              value={insight.text}
              onChange={(e) => updateInsight(insight.id, { text: e.target.value })}
              className="w-full px-2 py-1 text-[12.5px] text-[#111827] border border-[#6B7280] rounded-[1px] bg-white focus:outline-none focus:border-[#2E5D7C]"
            />

            <div className="mt-2 space-y-1">
              {(['positive', 'neutral', 'negative'] as InsightSentiment[]).map(
                (sentiment) => (
                  <label
                    key={sentiment}
                    className="flex items-center gap-2 text-[12px] text-[#2F536E] cursor-pointer w-fit"
                  >
                    <input
                      type="radio"
                      name={`insight-sentiment-${insight.id}`}
                      checked={insight.sentiment === sentiment}
                      onChange={() => updateInsight(insight.id, { sentiment })}
                      className="accent-[#1F2937] cursor-pointer"
                    />
                    <span className="capitalize">{sentiment}</span>
                  </label>
                )
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Preview Footer */}
      <div className="px-7 pt-4 pb-6 border-t border-[#E5E7EB] bg-[#FFFFFF]">
        <div className="text-[12px] font-medium tracking-[0.02em] text-[#2F536E] uppercase mb-3">
          Preview
        </div>
        <InsightsPreviewStrip insights={insights} />
      </div>
    </div>
  );
}
