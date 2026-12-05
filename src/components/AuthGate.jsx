import { useState } from 'react';
import { User, Lock, ArrowRight, EyeOff } from 'lucide-react';
import ProjectFooter from './ProjectFooter';

/**
 * Sign-in / sign-up screen.
 * - upgrading: a guest is creating an account; their local data is carried over on sign-up.
 */
export default function AuthGate({ onSubmit, onGuest, onBack, onRetry, feedback, upgrading }) {
  const [isSignUp, setIsSignUp] = useState(Boolean(upgrading));
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!user.trim() || !pass.trim() || busy) return;
    setBusy(true);
    try {
      await onSubmit({ username: user.trim().toLowerCase(), password: pass.trim(), isSignUp });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] flex flex-col items-center justify-between p-4">
      <div className="flex-grow" />
      <div className="w-full max-w-sm bg-[#1c1b1f] border border-[#2d2b30] rounded-[28px] p-6 shadow-xl space-y-5">
        <div className="text-center">
          <span className="text-[11px] font-bold tracking-widest text-[#aac7ff] uppercase">Task Manager v6</span>
          <h1 className="text-xl font-medium text-[#e3e3e3] mt-1">{isSignUp ? 'Create Account' : 'Sign In'}</h1>
          {upgrading && isSignUp && (
            <p className="text-[11px] text-neutral-400 mt-1">Your guest tasks will be moved into the new account.</p>
          )}
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div className="relative">
            <User className="absolute left-3 top-3 h-4 w-4 text-[#919191]" aria-hidden="true" />
            <input
              type="text" placeholder="Username" aria-label="Username" autoComplete="username"
              value={user} onChange={(e) => setUser(e.target.value)}
              className="w-full bg-[#121212] border border-[#49454f] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]"
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-[#919191]" aria-hidden="true" />
            <input
              type="password" placeholder={isSignUp ? 'Password (8+ characters)' : 'Password'} aria-label="Password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              value={pass} onChange={(e) => setPass(e.target.value)}
              className="w-full bg-[#121212] border border-[#49454f] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]"
            />
          </div>

          {feedback && (
            <div role="alert" className="text-[11px] text-center text-[#ffb4a2] bg-[#2d1f1c] p-2 rounded-lg border border-[#4d2d26]">
              {feedback}
              {onRetry && (
                <button type="button" onClick={onRetry} className="ml-2 underline underline-offset-2">Retry</button>
              )}
            </div>
          )}

          <button
            type="submit" disabled={busy}
            className="w-full py-2.5 bg-[#aac7ff] text-[#002f66] rounded-xl font-semibold text-xs tracking-wide hover:bg-[#b6c4ff] disabled:opacity-60 transition-all flex items-center justify-center gap-1.5"
          >
            {busy ? 'Please wait…' : isSignUp ? 'Register Account' : 'Unlock Dashboard'} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>

        <button
          type="button" onClick={() => setIsSignUp(!isSignUp)}
          className="w-full text-[11px] text-neutral-400 hover:text-[#aac7ff] transition-colors"
        >
          {isSignUp ? 'Already have an account? Sign in' : "New here? Create an account"}
        </button>

        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-[#2d2b30]" />
          <span className="flex-shrink mx-3 text-[11px] text-[#79747e] font-medium uppercase tracking-wider">Or</span>
          <div className="flex-grow border-t border-[#2d2b30]" />
        </div>

        <div className="bg-[#19161d] border border-[#362f42] rounded-2xl p-3.5 space-y-2">
          <div className="flex gap-2 items-start">
            <EyeOff className="h-4 w-4 text-[#ffb4a2] mt-0.5 flex-shrink-0" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-[#c4c6cf]">
              <strong>Guest Mode:</strong> Work without an account. Data is saved locally to this device and browser only.
            </p>
          </div>
          <button
            type="button" onClick={upgrading ? onBack : onGuest}
            className="w-full py-2 bg-[#25232a] border border-[#49454f] hover:border-[#aac7ff] text-[#e3e3e3] rounded-xl font-medium text-xs transition-colors"
          >
            {upgrading ? 'Back to guest workspace' : 'Continue as Guest'}
          </button>
        </div>
      </div>
      <div className="flex-grow" />
      <ProjectFooter />
    </div>
  );
}
