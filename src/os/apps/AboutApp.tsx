import React from 'react';
import { PORTFOLIO_DATA } from '../../data/portfolioData';

export const AboutApp: React.FC = () => {
  const { profile, education, entranceScores, hackathons, certifications } = PORTFOLIO_DATA;

  return (
    <div className="p-6 space-y-6 text-[#3B262D]">
      {/* Hero Intro */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-[#EED9E0]">
        <div className="w-16 h-16 rounded-2xl bg-[#F4D5DF] border border-[#E6B8C7] flex items-center justify-center shrink-0">
          <span className="font-display text-2xl font-semibold text-[#6F3B4D] tracking-tight">
            {profile.initials}
          </span>
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-3xl font-semibold text-[#2E1B21] leading-tight">
            {profile.name}
          </h2>
          <p className="text-sm font-medium text-[#8B4D61] mt-0.5">{profile.role}</p>
          <p className="text-xs text-[#72535D] mt-1">
            {profile.institution} · {profile.location}
          </p>
        </div>
      </div>

      {/* Introduction */}
      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold text-[#4B2E38]">Introduction</h3>
        <div className="space-y-2 text-[13.5px] leading-relaxed text-[#573B44]">
          {profile.bio.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>
        <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7C5A65]">
          <span>Languages: {profile.languages.join(' · ')}</span>
          <span aria-hidden="true">·</span>
          <span>{profile.availability}</span>
        </div>
      </section>

      {/* Education */}
      <section className="space-y-3 pt-2 border-t border-[#F2E2E7]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#4B2E38]">Education</h3>
          <span className="text-xs text-[#84626D] tabular-nums">
            {entranceScores.map((s) => `${s.label}: ${s.value}`).join(' · ')}
          </span>
        </div>
        <div className="divide-y divide-[#F4E6EA]">
          {education.map((edu, idx) => (
            <div key={idx} className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
              <div>
                <div className="text-[13.5px] font-semibold text-[#3A2229]">{edu.degree}</div>
                <div className="text-xs text-[#70505A]">{edu.institution}</div>
              </div>
              <div className="text-xs text-[#8B4D61] font-medium tabular-nums shrink-0">
                {edu.period} · {edu.score}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hackathons & Achievements */}
      <section className="space-y-2.5 pt-2 border-t border-[#F2E2E7]">
        <h3 className="text-sm font-semibold text-[#4B2E38]">Hackathons & Achievements</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {hackathons.map((item, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-[#FDF8F9] border border-[#EFE0E5]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#3A2229]">{item.event}</span>
                <span className="text-[11px] font-medium text-[#9B5067] shrink-0">
                  {item.outcome}
                </span>
              </div>
              <p className="text-xs text-[#6F505A] mt-1 leading-relaxed">{item.summary}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Certifications */}
      <section className="space-y-2.5 pt-2 border-t border-[#F2E2E7]">
        <h3 className="text-sm font-semibold text-[#4B2E38]">Certifications</h3>
        <div className="divide-y divide-[#F4E6EA]">
          {certifications.map((cert, idx) => (
            <div key={idx} className="py-2 flex items-baseline justify-between gap-3 text-xs">
              <span className="font-medium text-[#3D252C]">{cert.title}</span>
              <span className="text-[#785963]">{cert.focus}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
