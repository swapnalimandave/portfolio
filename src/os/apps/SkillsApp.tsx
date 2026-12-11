import React from 'react';
import { PORTFOLIO_DATA } from '../../data/portfolioData';

export const SkillsApp: React.FC = () => {
  const { skills } = PORTFOLIO_DATA;

  return (
    <div className="p-6 space-y-5 text-[#3B262D]">
      <div className="pb-4 border-b border-[#EFE0E5]">
        <h2 className="font-display text-2xl font-semibold text-[#2E1B21]">
          Skills & Technical Foundation
        </h2>
        <p className="text-xs text-[#785963] mt-1">
          Verified languages, frameworks, core computer science topics, and engineering tools used across coursework and projects.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {skills.map((group) => (
          <section
            key={group.id}
            className="p-4 rounded-xl bg-[#FDF8F9] border border-[#EFE0E5] space-y-2.5"
          >
            <h3 className="text-xs font-semibold text-[#8A4A5E]">{group.category}</h3>
            <ul className="space-y-1.5 text-[13px] text-[#432B33]">
              {group.items.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C9859A] shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
};
