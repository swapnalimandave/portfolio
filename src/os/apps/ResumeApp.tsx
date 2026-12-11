import React from 'react';
import { Download, FileText } from 'lucide-react';
import { PORTFOLIO_DATA } from '../../data/portfolioData';

export const ResumeApp: React.FC = () => {
  const { resume, profile, education, skills, hackathons, projects } = PORTFOLIO_DATA;

  if (resume.available && resume.pdfUrl) {
    return (
      <div className="flex flex-col h-full text-[#3B262D]">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#EFE0E5] bg-[#FCF7F8]">
          <div className="flex items-center gap-2 text-xs font-medium text-[#4A2E37]">
            <FileText className="w-4 h-4 text-[#A45B73]" />
            <span>{resume.fileName}</span>
          </div>
          <a
            href={resume.pdfUrl}
            download={resume.fileName}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#3D262E] text-white hover:bg-[#543540] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </a>
        </div>
        <iframe
          src={resume.pdfUrl}
          title="Swapnali Mandave Resume PDF"
          className="flex-1 w-full border-0 bg-white"
        />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5 text-[#3B262D]">
      {/* Honest PDF Integration Ready Notice */}
      <div className="p-4 rounded-xl bg-[#FDF7F9] border border-[#EAD4DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#3A2229]">
            <FileText className="w-4 h-4 text-[#A45B73]" />
            <span>Resume PDF Integration Ready</span>
          </div>
          <p className="text-xs text-[#6D4E58] leading-relaxed">{resume.statusMessage}</p>
        </div>
        <button
          type="button"
          disabled
          className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#EFE1E6] text-[#8F6F7A] cursor-not-allowed shrink-0 whitespace-nowrap"
        >
          PDF Pending Upload
        </button>
      </div>

      {/* Verified Summary Sheet */}
      <div className="p-5 rounded-xl bg-white border border-[#EFE0E5] space-y-4">
        <div className="border-b border-[#F2E4E9] pb-3">
          <h2 className="font-display text-2xl font-semibold text-[#2E1B21]">{profile.name}</h2>
          <p className="text-xs text-[#7D5763] mt-0.5">
            {profile.role} · {profile.institution}
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[#8A4A5E]">Academic Record</h3>
          {education.map((edu, idx) => (
            <div key={idx} className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-[#3C242C]">
                {edu.degree} — {edu.institution}
              </span>
              <span className="text-[#785963] tabular-nums shrink-0">{edu.score}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#F4E8EC]">
          <h3 className="text-xs font-semibold text-[#8A4A5E]">Technical Stack</h3>
          <div className="space-y-1 text-xs text-[#543942]">
            {skills.map((cat) => (
              <div key={cat.id}>
                <span className="font-semibold text-[#3C242C]">{cat.category}:</span>{' '}
                <span>{cat.items.join(', ')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#F4E8EC]">
          <h3 className="text-xs font-semibold text-[#8A4A5E]">Selected Projects</h3>
          <ul className="space-y-1 text-xs text-[#543942]">
            {projects.map((p) => (
              <li key={p.id}>
                <span className="font-semibold text-[#3C242C]">{p.name}</span> — {p.tagline} (
                {p.technologies.slice(0, 3).join(', ')})
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#F4E8EC]">
          <h3 className="text-xs font-semibold text-[#8A4A5E]">Hackathons</h3>
          <p className="text-xs text-[#543942]">
            {hackathons.map((h) => `${h.event} (${h.outcome})`).join(' · ')}
          </p>
        </div>
      </div>
    </div>
  );
};
