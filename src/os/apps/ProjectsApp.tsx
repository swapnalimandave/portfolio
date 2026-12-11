import React, { useState } from 'react';
import { ExternalLink, FolderGit2 } from 'lucide-react';
import { PORTFOLIO_DATA, ProjectItem } from '../../data/portfolioData';

const ProjectPreviewVisual: React.FC<{ project: ProjectItem }> = ({ project }) => {
  const [imgError, setImgError] = useState(false);

  if (project.previewImage && !imgError) {
    return (
      <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden border border-[#EAD6DD] bg-[#FBF4F6]">
        <img
          src={project.previewImage}
          alt={`${project.name} application preview`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  // Bespoke vector architectural preview for VisualDSA and myportfolio (or fallback)
  if (project.previewKind === 'visualdsa') {
    const bars = [44, 78, 32, 92, 58, 68, 24, 84, 52];
    return (
      <div className="w-full aspect-[16/9] rounded-xl border border-[#EAD6DD] bg-[#FCF7F8] p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-[11px] text-[#7D5763]">
          <span className="font-medium">VisualDSA · Sorting & Graph Trace</span>
          <span className="font-mono tabular-nums">O(n log n)</span>
        </div>
        <div className="flex items-end justify-center gap-2.5 h-28 px-4 pt-2">
          {bars.map((val, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1">
              <div
                className="w-full rounded-t-md transition-all"
                style={{
                  height: `${val}%`,
                  backgroundColor: idx === 3 || idx === 7 ? '#B56576' : '#E7C5D0'
                }}
              />
              <span className="text-[9px] font-mono tabular-nums text-[#8B6873]">{val}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between text-[11px] text-[#6D4D57] border-t border-[#F2E4E8] pt-2">
          <span>Step-by-step execution · Pseudocode · Interview Prep</span>
          <span>Play / Pause / Step</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full aspect-[16/9] rounded-xl border border-[#EAD6DD] bg-[#FAF2F4] p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between text-[11px] text-[#7D5763]">
        <span>Personal Portfolio Architecture</span>
        <span className="font-mono">React · TypeScript</span>
      </div>
      <div className="space-y-1.5">
        <div className="font-display text-2xl font-semibold text-[#3B262D]">Swapnali Mandave</div>
        <div className="text-xs text-[#73515C]">
          Projects · Education Timeline · Hackathons · Skills · PDF Export
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EEDCE2] text-[11px] text-[#6F4D58]">
        <div className="p-2 rounded-lg bg-white/80 border border-[#F0E1E6]">Project Showcase</div>
        <div className="p-2 rounded-lg bg-white/80 border border-[#F0E1E6]">Academic History</div>
        <div className="p-2 rounded-lg bg-white/80 border border-[#F0E1E6]">Resume Export</div>
      </div>
    </div>
  );
};

export const ProjectsApp: React.FC = () => {
  const { projects } = PORTFOLIO_DATA;
  const [selectedId, setSelectedId] = useState<string>(projects[0].id);

  const activeProject = projects.find((p) => p.id === selectedId) ?? projects[0];

  return (
    <div className="flex flex-col sm:flex-row h-full min-h-0 text-[#3B262D]">
      {/* Left Sidebar Selector */}
      <aside className="sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-r border-[#EFE1E6] bg-[#FCF7F8] p-3 space-y-1">
        <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[#8A6672]">
          GitHub Repositories ({projects.length})
        </div>
        <div className="flex sm:flex-col gap-1 overflow-x-auto sm:overflow-x-visible">
          {projects.map((project) => {
            const isSelected = project.id === activeProject.id;
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => setSelectedId(project.id)}
                className={`text-left px-3 py-2 rounded-lg text-xs transition-colors shrink-0 sm:shrink ${
                  isSelected
                    ? 'bg-[#F3D4DF] text-[#351D25] font-semibold'
                    : 'text-[#674852] hover:bg-[#F7EAEF]'
                }`}
              >
                <div className="truncate">{project.name}</div>
                <div className="text-[11px] text-[#8A6873] truncate hidden sm:block mt-0.5">
                  {project.technologies.slice(0, 2).join(' · ')}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Project Detail Pane */}
      <div className="flex-1 p-5 space-y-4 overflow-y-auto blush-scroll">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#2E1B21] leading-tight">
              {activeProject.name}
            </h2>
            <p className="text-xs text-[#884F62] font-medium mt-0.5">{activeProject.tagline}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={activeProject.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#3D262E] text-white hover:bg-[#53343F] transition-colors whitespace-nowrap"
            >
              <FolderGit2 className="w-3.5 h-3.5" />
              <span>GitHub</span>
            </a>
            {activeProject.liveDemoUrl && (
              <a
                href={activeProject.liveDemoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F4D3DE] text-[#3D222B] hover:bg-[#ECC2D0] transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Live Demo</span>
              </a>
            )}
          </div>
        </div>

        <ProjectPreviewVisual project={activeProject} />

        <div className="space-y-3.5 text-[13px] leading-relaxed text-[#543942]">
          <div>
            <h3 className="text-xs font-semibold text-[#3F252E] mb-1">Overview</h3>
            <p>{activeProject.description}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FCF7F8] border border-[#EFE1E6]">
            <h3 className="text-xs font-semibold text-[#3F252E] mb-1">Problem Solved</h3>
            <p className="text-xs leading-relaxed text-[#644650]">{activeProject.problemSolved}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#3F252E] mb-1.5">Main Features</h3>
            <ul className="space-y-1 text-xs text-[#5E414B]">
              {activeProject.features.map((feat, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#B1627B] mt-0.5" aria-hidden="true">
                    —
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2 border-t border-[#F2E3E8]">
            <h3 className="text-xs font-semibold text-[#3F252E] mb-1">Technologies Used</h3>
            <p className="text-xs text-[#7D5563] font-medium">
              {activeProject.technologies.join(' · ')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
