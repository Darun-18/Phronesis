import { Link } from 'react-router-dom';
import { Bookmark, Eye, FileText, Globe, Lock, Shield, Users } from 'lucide-react';

const VISIBILITY_BADGE = {
  PRIVATE: { label: 'Private', icon: Lock, cls: 'bg-slate-100 text-slate-700' },
  COLLEGE: { label: 'College', icon: Users, cls: 'bg-blue-50 text-blue-700' },
  PUBLIC: { label: 'Public', icon: Globe, cls: 'bg-emerald-50 text-emerald-700' },
  LINK: { label: 'Link Only', icon: Shield, cls: 'bg-amber-50 text-amber-800' },
};

export const formatBytes = (bytes) => {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
};

export default function ResourceCard({ resource, actions }) {
  const badge = VISIBILITY_BADGE[resource.visibility] || VISIBILITY_BADGE.PRIVATE;
  const BadgeIcon = badge.icon;

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-navy-200">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-navy-50 px-2 py-1 font-mono text-xs font-bold text-navy-800">
              {resource.fileType}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
            >
              <BadgeIcon className="h-3 w-3" />
              {badge.label}
            </span>
            {resource.hasUpdate && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                v{resource.currentVersion} Update
              </span>
            )}
          </div>
          {resource.isBookmarked && <Bookmark className="h-4 w-4 fill-navy-700 text-navy-700" />}
        </div>

        <Link
          to={`/resources/${resource.id}`}
          className="mt-3 block text-base font-bold text-slate-900 hover:text-navy-800"
        >
          {resource.title}
        </Link>

        {resource.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {resource.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
          {resource.college?.name && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5">{resource.college.name}</span>
          )}
          {resource.subject?.name && (
            <span className="rounded-md bg-navy-50 px-2 py-0.5 text-navy-800">
              {resource.subject.name}
            </span>
          )}
          {resource.unit?.title && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5">
              Unit {resource.unit.unitNumber}: {resource.unit.title}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <FileText className="h-3.5 w-3.5" />
            {formatBytes(resource.fileSize)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {resource.viewCount ?? 0}
          </span>
          {resource.owner?.name && <span>by {resource.owner.name}</span>}
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/resources/${resource.id}/view`}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Read
          </Link>
          {actions}
        </div>
      </div>
    </div>
  );
}
