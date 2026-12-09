import React, { useState } from 'react';
import { CheckCircle2, Clock, Search } from 'lucide-react';
import { api } from '../api';
import { BOOKING_STATUS_FLOW } from '../../shared/types';

interface PublicTrackPageProps {
  initialBookingId?: string;
  onStartBooking: () => void;
}

export const PublicTrackPage: React.FC<PublicTrackPageProps> = ({ initialBookingId = '', onStartBooking }) => {
  const [query, setQuery] = useState(initialBookingId || 'FG-2612-2018');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.trackBookingPublic>> | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.trackBookingPublic(query.trim());
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Unable to find booking.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#13315C]">Track Booking Status</h1>
            <p className="text-sm text-slate-600 mt-1">
              Enter your FABGUARD booking ID (for example <span className="font-mono-tabular">FG-2612-2018</span> or{' '}
              <span className="font-mono-tabular">FG-2612-2024</span>) to inspect live assignment and service timestamps.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartBooking}
            className="px-4 py-2.5 min-h-[40px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
          >
            New Booking
          </button>
        </div>

        <form onSubmit={handleTrack} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter Booking ID (e.g. FG-2612-2018)"
            className="flex-1 min-h-[44px] px-4 py-2.5 bg-[#F7FAFC] border border-slate-300 rounded-lg text-sm font-mono-tabular uppercase focus:outline-none focus:ring-2 focus:ring-[#33A4D2]"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 min-h-[44px] fg-btn-primary disabled:opacity-50 text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Checking...' : 'Check Status'}</span>
          </button>
        </form>

        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>
        )}
      </div>

      {result && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs font-mono-tabular text-slate-500">
                Booking ID: {result.id} · {result.localityName} ({result.pinCode})
                {result.isFamilyAssisted ? ' · Family-Assisted' : ''}
              </p>
              <h2 className="text-xl font-bold text-[#13315C] mt-1">{result.serviceName}</h2>
              <p className="text-sm text-slate-600 mt-1">{result.acknowledgementMessage}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Current Status</p>
              <p className="text-base font-bold text-[#13315C]">{result.status}</p>
              <p className="text-xs text-slate-500 mt-1">{result.expectedAssignmentWindow}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Appointment Window</p>
              <p className="font-semibold text-slate-900 font-mono-tabular">
                {result.preferredDate} · {result.preferredSlot}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Assigned Professional</p>
              <p className="font-semibold text-slate-900">{result.partnerName}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Last Updated</p>
              <p className="font-medium text-slate-700 font-mono-tabular">
                {new Date(result.updatedAt).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {result.status !== 'Cancelled' && (
            <div className="pt-2">
              <p className="text-xs font-semibold text-slate-700 mb-3">12-Stage Service Progress</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                {BOOKING_STATUS_FLOW.map((stage, idx) => {
                  const currentIdx = BOOKING_STATUS_FLOW.indexOf(result.status);
                  const reached = currentIdx >= idx;
                  return (
                    <div
                      key={stage}
                      className={`p-2.5 rounded-lg border text-xs flex items-start gap-1.5 ${
                        reached
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      {reached ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span>{stage}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 space-y-2">
            <p className="text-xs font-semibold text-slate-700">Status &amp; Assignment Timestamps</p>
            <div className="space-y-2">
              {result.history.map((h) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 last:border-b-0">
                  <div>
                    <span className="font-semibold text-[#13315C]">{h.status}</span>
                    <span className="text-slate-600 ml-2">{h.note}</span>
                  </div>
                  <span className="font-mono-tabular text-slate-500">
                    {new Date(h.timestamp).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
