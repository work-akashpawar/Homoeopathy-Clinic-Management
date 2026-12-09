import React from 'react';
import { 
  Download, 
  Smartphone, 
  Laptop, 
  CheckCircle2, 
  X, 
  Share, 
  PlusSquare, 
  WifiOff, 
  Zap, 
  ShieldCheck,
  MoreVertical,
  ExternalLink
} from 'lucide-react';
import { usePWAInstall } from '../services/usePWAInstall';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { canPromptDirectly, isIOS, isAndroid, isInIframe, isInstalled, isStandalone, install } = usePWAInstall();

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    if (canPromptDirectly) {
      const success = await install();
      if (success) {
        onClose();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 relative animate-in zoom-in-95 duration-200 overflow-hidden max-h-[90vh] overflow-y-auto">
        
        {/* Decorative Top Accent */}
        <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5 mb-5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-md shadow-emerald-700/20 shrink-0">
            <Download className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <span>Install HomeoClinic App</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                PWA
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Install to your Laptop or Mobile device for instant access
            </p>
          </div>
        </div>

        {/* Key Benefits Grid */}
        <div className="grid grid-cols-2 gap-2.5 mb-6 text-xs">
          <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl">
            <div className="flex items-center gap-2 text-emerald-800 font-bold mb-1">
              <WifiOff className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>100% Offline Ready</span>
            </div>
            <p className="text-[11px] text-emerald-950/80 leading-relaxed">
              Full clinic functionality with IndexedDB even without any internet.
            </p>
          </div>

          <div className="p-3 bg-sky-50/70 border border-sky-100 rounded-xl">
            <div className="flex items-center gap-2 text-sky-800 font-bold mb-1">
              <Zap className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Fast Native Feel</span>
            </div>
            <p className="text-[11px] text-sky-950/80 leading-relaxed">
              Launches standalone with zero browser tabs or URL bars.
            </p>
          </div>

          <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-xl">
            <div className="flex items-center gap-2 text-purple-800 font-bold mb-1">
              <Laptop className="w-4 h-4 text-purple-600 shrink-0" />
              <span>Laptop & Mobile</span>
            </div>
            <p className="text-[11px] text-purple-950/80 leading-relaxed">
              Responsive touch and keyboard layouts on Windows, Mac, iPad & Phones.
            </p>
          </div>

          <div className="p-3 bg-amber-50/70 border border-amber-100 rounded-xl">
            <div className="flex items-center gap-2 text-amber-800 font-bold mb-1">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Auto Cloud Sync</span>
            </div>
            <p className="text-[11px] text-amber-950/80 leading-relaxed">
              Silently syncs offline notes to your Google Drive when back online.
            </p>
          </div>
        </div>

        {/* Installation Instructions / Action */}
        {isStandalone || isInstalled ? (
          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center gap-3 text-emerald-900 text-xs font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>The app is already installed and running in standalone mode!</span>
          </div>
        ) : canPromptDirectly ? (
          <div className="space-y-3">
            <button
              onClick={handleInstallClick}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-2xl text-sm font-bold shadow-lg shadow-emerald-600/25 transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Install to this Device Now</span>
            </button>
            <p className="text-center text-[11px] text-slate-400">
              One-click install supported by your browser. Creates a home screen / desktop app icon.
            </p>
          </div>
        ) : isInIframe ? (
          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-3 text-xs">
            <div className="font-bold text-amber-900 flex items-center gap-1.5">
              <ExternalLink className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Open in Full Browser Tab to Install</span>
            </div>
            <p className="text-amber-900/90 text-[11px] leading-relaxed">
              Browsers do not allow PWA installation from inside an embedded preview frame. Open this app directly in a full Chrome, Edge, or Safari tab, then tap <strong>Install App</strong>.
            </p>
            <div className="pt-1 text-right">
              <button
                onClick={onClose}
                className="px-4 py-1.5 bg-amber-200 hover:bg-amber-300 text-amber-950 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        ) : isIOS ? (
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-slate-700" />
              <span>Install on iPhone / iPad (Safari):</span>
            </div>
            <ol className="space-y-2 text-slate-600 list-decimal pl-4 text-[11px] leading-relaxed">
              <li>
                Make sure you opened this page in <strong>Safari</strong> (not inside WhatsApp or Instagram).
              </li>
              <li>
                Tap the <strong className="text-slate-900 inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 text-blue-600" /> Share</strong> button in the bottom Safari toolbar.
              </li>
              <li>
                Scroll down and select <strong className="text-slate-900 inline-flex items-center gap-1"><PlusSquare className="w-3.5 h-3.5 text-slate-700" /> Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> at the top right to create the HomeoClinic icon on your home screen.
              </li>
            </ol>
            <div className="pt-2 text-right">
              <button
                onClick={onClose}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        ) : isAndroid ? (
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-slate-700" />
              <span>Install on Android (Chrome):</span>
            </div>
            <ol className="space-y-2 text-slate-600 list-decimal pl-4 text-[11px] leading-relaxed">
              <li>
                If opened inside WhatsApp or another app, tap the menu and choose <strong>Open in Chrome</strong> first.
              </li>
              <li>
                In Chrome, tap the <strong className="text-slate-900 inline-flex items-center gap-0.5"><MoreVertical className="w-3.5 h-3.5" /> three-dot menu</strong> in the top-right corner.
              </li>
              <li>
                Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm <strong>Install</strong>.
              </li>
            </ol>
            <div className="pt-2 text-right">
              <button
                onClick={onClose}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <Laptop className="w-4 h-4 text-slate-600" />
              <span>Install on Laptop / Desktop (Chrome or Edge):</span>
            </div>
            <ol className="space-y-2 text-slate-600 list-decimal pl-4 text-[11px] leading-relaxed">
              <li>
                Look for the <strong>Install icon</strong> (monitor with a down arrow) on the right side of the browser address bar.
              </li>
              <li>
                Or open the browser menu (<strong>⋮</strong> in Chrome / <strong>⋯</strong> in Edge) → <strong>Cast, save, and share</strong> → <strong>Install Homeopathic Clinic Management System</strong>.
              </li>
            </ol>
            <div className="pt-1 text-right">
              <button
                onClick={onClose}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
