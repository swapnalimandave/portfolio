import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { PORTFOLIO_DATA } from '../../data/portfolioData';

export const ContactApp: React.FC = () => {
  const { contact, profile } = PORTFOLIO_DATA;
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard API fallback ignored safely
    }
  };

  return (
    <div className="p-6 space-y-5 text-[#3B262D]">
      <div className="pb-4 border-b border-[#EFE0E5]">
        <h2 className="font-display text-2xl font-semibold text-[#2E1B21]">
          Connect with {profile.name}
        </h2>
        <p className="text-xs text-[#785963] mt-1">{profile.availability}</p>
      </div>

      <div className="space-y-2.5">
        {[
          {
            key: 'personal',
            label: 'Personal Email',
            value: contact.personalEmail,
            href: `mailto:${contact.personalEmail}`,
            icon: Mail
          },
          {
            key: 'college',
            label: 'College Email',
            value: contact.collegeEmail,
            href: `mailto:${contact.collegeEmail}`,
            icon: Mail
          },
          {
            key: 'phone',
            label: 'Phone',
            value: contact.phone,
            href: `tel:${contact.phone.replace(/\s+/g, '')}`,
            icon: Phone
          }
        ].map((item) => {
          const Icon = item.icon;
          const isCopied = copiedKey === item.key;
          return (
            <div
              key={item.key}
              className="p-3.5 rounded-xl bg-[#FDF8F9] border border-[#EFE0E5] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#F4D9E2] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-[#87495E]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-[#83626D]">{item.label}</div>
                  <a
                    href={item.href}
                    className="text-[13px] font-medium text-[#3A2229] hover:text-[#984D66] truncate block"
                  >
                    {item.value}
                  </a>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(item.key, item.value)}
                aria-label={`Copy ${item.label}`}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#EBD6DD] text-[#5C3A45] hover:bg-[#F7EAEF] transition-colors inline-flex items-center gap-1 shrink-0"
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-[#5D8563]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{isCopied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          );
        })}

        <div className="p-3.5 rounded-xl bg-[#FDF8F9] border border-[#EFE0E5] flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#F4D9E2] flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4 text-[#87495E]" />
          </div>
          <div>
            <div className="text-[11px] text-[#83626D]">Location</div>
            <div className="text-[13px] font-medium text-[#3A2229]">{contact.location}</div>
          </div>
        </div>
      </div>

      {/* Professional Links */}
      <div className="pt-2 border-t border-[#F2E3E8] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#8A4A5E]">Verified Profiles</h3>
        <div className="flex flex-wrap gap-2.5">
          <a
            href={contact.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#3D262E] text-white hover:bg-[#543540] transition-colors"
          >
            <span>LinkedIn Profile</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={contact.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#F4D3DE] text-[#3D222B] hover:bg-[#ECC2D0] transition-colors"
          >
            <span>GitHub Profile</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={contact.previousPortfolioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white border border-[#E8D2D9] text-[#4E313A] hover:bg-[#FAF1F4] transition-colors"
          >
            <span>Previous Portfolio</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
