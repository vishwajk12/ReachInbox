import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Slack, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { api, getSlackStatus, connectSlack, disconnectSlack as disconnectSlackApi } from '../services/api';

export const SlackWidget: React.FC = () => {
  const { user, checkUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [status, setStatus] = useState<{ connected: boolean; teamName?: string; channelName?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Manual Webhook Form States
  const [showManual, setShowManual] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [channelName, setChannelName] = useState('');
  const [teamName, setTeamName] = useState('');

  // Fetch Slack status on mount
  useEffect(() => {
    let isMounted = true;
    getSlackStatus()
      .then((data) => {
        if (isMounted) setStatus(data);
      })
      .catch(() => {
        if (isMounted) setStatus({ connected: false });
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleOAuthConnect = () => {
    setIsConnecting(true);
    setError(null);
    connectSlack(); // Performs window.location.href redirect to /api/slack/connect
  };

  const handleDisconnect = async () => {
    setLoading(true);
    setError(null);
    try {
      await disconnectSlackApi();
      setStatus({ connected: false });
      if (checkUser) await checkUser();
      setShowManual(false);
      setWebhookUrl('');
    } catch (err) {
      setError('Unable to disconnect Slack. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl) {
      setError('Webhook URL is required');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.post('/api/slack/connect-manual', {
        webhookUrl,
        channelName: channelName || '#general',
        teamName: teamName || 'Local Workspace',
      });
      setStatus({
        connected: true,
        teamName: teamName || 'Local Workspace',
        channelName: channelName || '#general',
      });
      if (checkUser) await checkUser();
      setShowManual(false);
    } catch (err) {
      setError('Unable to connect Slack. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  const isConnected = status ? status.connected : !!user.slackConnected;
  const displayTeam = status?.teamName || user.slackTeam || 'Slack Workspace';
  const displayChannel = status?.channelName || user.slackChannel || '#general';

  return (
    <div className="glass p-5 rounded-2xl border-white/5 transition-all duration-200 space-y-4 text-left">
      <div className="flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
        
        {/* Left Side: Status Info */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-slate-800 flex items-center justify-center border border-white/10 shrink-0">
            <Slack className={`h-6 w-6 ${isConnected ? 'text-emerald-400' : 'text-slate-400'}`} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
              Slack Notifications
              {isConnected ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold">
                  <CheckCircle2 className="h-3 w-3" /> ✓ Slack Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[10px] font-semibold">
                  <AlertTriangle className="h-2.5 w-2.5" /> Disconnected
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 max-w-sm">
              {isConnected
                ? `Sending rate-limit alerts to ${displayChannel} in '${displayTeam}'.`
                : 'Connect your Slack workspace via OAuth 2.0 to receive rate limit alerts.'}
            </p>
          </div>
        </div>

        {/* Right Side: Action Triggers */}
        <div className="flex items-center gap-2">
          {isConnected ? (
            <button
              onClick={handleDisconnect}
              disabled={loading}
              className="text-xs font-bold px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/20 text-rose-300 transition-all flex items-center gap-1.5"
            >
              {loading && <Loader2 className="h-3 w-3 animate-spin" />}
              Disconnect Slack
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={handleOAuthConnect}
                disabled={isConnecting}
                className="text-xs font-bold px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-500/40 text-white transition-all shadow-md flex items-center gap-2 active:scale-[0.98]"
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Connecting...
                  </>
                ) : (
                  <>
                    <Slack className="h-4 w-4" /> Connect Slack
                  </>
                )}
              </button>
              
              <button
                onClick={() => setShowManual(!showManual)}
                className="text-xs font-semibold px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all"
                title="Manual Webhook Options"
              >
                {showManual ? 'Close' : 'Manual'}
              </button>
            </div>
          )}
        </div>

      </div>

      {/* Manual Webhook Optional Form */}
      {showManual && !isConnected && (
        <form onSubmit={handleManualSubmit} className="pt-4 border-t border-white/5 space-y-3 max-w-xl">
          <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide">Manual Webhook Configuration</h4>
          
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-slate-400 uppercase">Incoming Webhook URL</label>
            <input
              type="url"
              required
              placeholder="https://hooks.slack.com/services/YOUR_WEBHOOK_URL"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              className="w-full text-xs bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-400 uppercase">Channel Name (Optional)</label>
              <input
                type="text"
                placeholder="#alerts"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                className="w-full text-xs bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-400 uppercase">Workspace Name (Optional)</label>
              <input
                type="text"
                placeholder="My Workspace"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full text-xs bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 rounded-xl text-xs transition-all shadow-md active:scale-[0.98]"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Webhook Connection
          </button>
        </form>
      )}

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-300 font-semibold">
          Unable to connect Slack. Please try again.
        </div>
      )}
    </div>
  );
};
export default SlackWidget;
