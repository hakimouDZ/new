import { useState, type FormEvent } from 'react';
import {
  ShieldCheck,
  Clock,
  MapPin,
  AppWindow,
  Eye,
  EyeOff,
  Globe,
  Play,
} from 'lucide-react';
import { getCopy } from '../i18n';
import type { LanguageCode } from '../types';

interface AuthGateProps {
  lang: LanguageCode;
  onToggleLang: () => void;
  onGoogleAuth: () => Promise<void>;
  onEmailAuth: (payload: {
    mode: 'signin' | 'signup';
    email: string;
    password: string;
    fullName: string;
  }) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onEnterPreview: () => void;
  signingIn: boolean;
  authError: string | null;
  authNotice: string | null;
}

export function AuthGate({
  lang,
  onToggleLang,
  onGoogleAuth,
  onEmailAuth,
  onResetPassword,
  onEnterPreview,
  signingIn,
  authError,
  authNotice,
}: AuthGateProps) {
  const t = getCopy(lang);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const features = [
    { icon: Clock, title: t.featureTimeTitle, desc: t.featureTimeDesc },
    { icon: AppWindow, title: t.featureAppsTitle, desc: t.featureAppsDesc },
    { icon: MapPin, title: t.featureMapTitle, desc: t.featureMapDesc },
    { icon: Eye, title: t.featureLiveTitle, desc: t.featureLiveDesc },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onEmailAuth({
      mode,
      email: email.trim(),
      password,
      fullName: fullName.trim(),
    });
  };

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {t.featureTimeTitle}
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {t.featureAppsTitle}
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {t.featureMapTitle}
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {t.featureLiveTitle}
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <Globe className="w-3.5 h-3.5 text-teal-700" />
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 flex items-center py-10 px-6">
        <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                <span>{t.brand} · {t.familyHubTagline}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
                {t.welcomeTitle}
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                {t.welcomeSubtitle}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-md">
              {/* Primary Cloud Auth + Preview Action */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={onGoogleAuth}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {t.continueWithGoogle}
                </button>

                <button
                  type="button"
                  onClick={onEnterPreview}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <Play className="w-3.5 h-3.5 text-teal-700" />
                  {t.tryInteractivePreview}
                </button>
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200" />
                <span className="shrink mx-3 text-xs text-slate-400">{t.orContinueWith}</span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMode('signin')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      mode === 'signin'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.signIn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('signup')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      mode === 'signup'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.authCreateAccount}
                  </button>
                </div>

                {mode === 'signup' && (
                  <div>
                    <label htmlFor="auth-fullname" className="block text-xs font-medium text-slate-700 mb-1">
                      {t.authFullName}
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ahmed"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1">
                    {t.authEmail}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="parent@example.com"
                    dir="ltr"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 mb-1">
                    {t.authPassword}
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      dir="ltr"
                      className="w-full px-3 py-2 pe-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? t.hidePasswordLabel : t.showPasswordLabel}
                      className="absolute inset-y-0 end-2.5 flex items-center text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 leading-relaxed">
                    {authError}
                  </div>
                )}

                {authNotice && (
                  <div role="status" className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-900 leading-relaxed">
                    {authNotice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {signingIn
                    ? '...'
                    : mode === 'signin'
                      ? t.signIn
                      : t.authCreateAccount}
                </button>

                <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setMode((m) => (m === 'signin' ? 'signup' : 'signin'))}
                    className="text-teal-700 hover:underline font-medium"
                  >
                    {mode === 'signin' ? t.authNeedAccount : t.authHaveAccount}
                  </button>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => onResetPassword(email.trim())}
                      disabled={signingIn || !email.trim()}
                      className="text-slate-500 hover:text-slate-800 disabled:opacity-40"
                    >
                      {t.authForgotPassword}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center">
            <div id="features" className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {features.map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="p-6 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 text-teal-700 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        0{idx + 1}. {feat.title}
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
