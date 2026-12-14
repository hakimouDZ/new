import { useEffect, useState } from 'react';
import { X, RefreshCw, Trash2 } from 'lucide-react';
import { getCopy } from '../i18n';
import type { ChildDevice, LanguageCode, PlatformType } from '../types';
import { AvatarImage } from './AvatarImage';

interface PairDeviceModalProps {
  lang: LanguageCode;
  open: boolean;
  editingChild?: ChildDevice | null;
  onClose: () => void;
  onSubmit: (input: {
    name: string;
    age: number;
    deviceName: string;
    platform: PlatformType;
    avatarUrl: string;
    pairingCode: string;
  }) => Promise<void>;
  onDeleteChild?: (childId: string) => Promise<void>;
}

const AVATAR_OPTIONS = [
  {
    label: 'Layla Avatar',
    url: '/src/assets/images/avatar_child_layla_1797276440299.jpg',
  },
  {
    label: 'Omar Avatar',
    url: '/src/assets/images/avatar_child_omar_1797276442164.jpg',
  },
];

function randomSixDigits(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function PairDeviceModal({
  lang,
  open,
  editingChild = null,
  onClose,
  onSubmit,
  onDeleteChild,
}: PairDeviceModalProps) {
  const t = getCopy(lang);
  const isEditing = Boolean(editingChild);

  const [name, setName] = useState('');
  const [age, setAge] = useState(10);
  const [deviceName, setDeviceName] = useState('');
  const [platform, setPlatform] = useState<PlatformType>('android');
  const [avatarUrl, setAvatarUrl] = useState(AVATAR_OPTIONS[0].url);
  const [pairingCode, setPairingCode] = useState(() => randomSixDigits());
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    if (editingChild) {
      setName(editingChild.name);
      setAge(editingChild.age);
      setDeviceName(editingChild.deviceName);
      setPlatform(editingChild.platform);
      setAvatarUrl(editingChild.avatarUrl || AVATAR_OPTIONS[0].url);
      setPairingCode(editingChild.pairingCode);
    } else {
      setName('');
      setAge(10);
      setDeviceName('');
      setPlatform('android');
      setAvatarUrl(AVATAR_OPTIONS[0].url);
      setPairingCode(randomSixDigits());
    }
  }, [open, editingChild]);

  if (!open) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !deviceName.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        age: Math.min(18, Math.max(3, age)),
        deviceName: deviceName.trim(),
        platform,
        avatarUrl,
        pairingCode,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingChild || !onDeleteChild) return;
    setSubmitting(true);
    try {
      await onDeleteChild(editingChild.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pair-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-lg"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="pair-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {isEditing ? t.editChildTitle : t.pairNewChildTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="flex items-center gap-3">
            {AVATAR_OPTIONS.map((opt) => (
              <button
                key={opt.url}
                type="button"
                onClick={() => setAvatarUrl(opt.url)}
                aria-label={opt.label}
                className={`rounded-full p-0.5 border-2 transition-colors ${
                  avatarUrl === opt.url ? 'border-teal-700' : 'border-transparent'
                }`}
              >
                <AvatarImage src={opt.url} name={opt.label} className="w-12 h-12" />
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="pair-child-name" className="block text-xs font-medium text-slate-600 mb-1">
                {t.childName}
              </label>
              <input
                id="pair-child-name"
                type="text"
                required
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sami"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="pair-child-age" className="block text-xs font-medium text-slate-600 mb-1">
                {t.childAge}
              </label>
              <input
                id="pair-child-age"
                type="number"
                min={3}
                max={18}
                value={age}
                onChange={(e) => setAge(Number(e.target.value) || 10)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pair-device-name" className="block text-xs font-medium text-slate-600 mb-1">
                {t.deviceModel}
              </label>
              <input
                id="pair-device-name"
                type="text"
                required
                maxLength={60}
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                placeholder="Galaxy A55"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="pair-platform" className="block text-xs font-medium text-slate-600 mb-1">
                {t.platform}
              </label>
              <select
                id="pair-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PlatformType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="android">Android</option>
                <option value="ios">iOS</option>
                <option value="ipados">iPadOS</option>
              </select>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">{t.pairingCodeLabel}</div>
              <div className="font-mono text-xl font-bold tracking-widest text-slate-900 tabular-nums">
                {pairingCode}
              </div>
            </div>
            {!isEditing && (
              <button
                type="button"
                onClick={() => setPairingCode(randomSixDigits())}
                className="p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-200 transition-colors"
                aria-label="Regenerate pairing code"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>

          {isEditing && onDeleteChild && (
            <div className="pt-2 border-t border-slate-200">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-800"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.removeDevice}
                </button>
              ) : (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between gap-3">
                  <span className="text-xs text-rose-800">{t.confirmRemoveDevice}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleDelete}
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
                    >
                      {t.removeDevice}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim() || !deviceName.trim()}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
            >
              {isEditing ? t.saveChanges : t.createDevice}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
