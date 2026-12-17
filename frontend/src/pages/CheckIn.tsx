import { FormEvent, useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Spinner } from '../components/ui';

export function CheckInPage() {
  const [reservationId, setReservationId] = useState('');
  const [scanToken, setScanToken] = useState('');
  const [qr, setQr] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadHistory = () => {
    api.get('/checkins/my').then((r) => setHistory(r.data.data)).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(loadHistory, []);

  const run = async (action: () => Promise<string>) => {
    setError(''); setMessage('');
    try { setMessage(await action()); loadHistory(); }
    catch (e) { setError(errorMessage(e)); }
  };

  const manualCheckIn = (event: FormEvent) => {
    event.preventDefault();
    return run(async () => {
      await api.post('/checkins', { reservationId: Number(reservationId) });
      return 'Checked in successfully';
    });
  };

  const showQr = () => run(async () => {
    const response = await api.get(`/checkins/qr/${Number(reservationId)}`);
    setQr(response.data.data);
    return 'QR code generated';
  });

  const scan = (event: FormEvent) => {
    event.preventDefault();
    return run(async () => {
      await api.post('/checkins', { qrToken: scanToken.trim() });
      setScanToken('');
      return 'QR check-in successful';
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Check-in</h1>
        <p className="text-sm text-slate-500">Check in to approved reservations. Unclaimed reservations are released 15 minutes after the start time.</p>
      </div>
      <ErrorBox message={error} />
      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Manual check-in / show QR">
          <form onSubmit={manualCheckIn} className="space-y-3">
            <Input label="Reservation ID" type="number" required value={reservationId} onChange={(e) => setReservationId(e.target.value)} />
            <div className="flex gap-2">
              <Button type="submit">Check in</Button>
              <Button type="button" variant="secondary" disabled={!reservationId} onClick={showQr}>Show QR</Button>
            </div>
          </form>
          {qr && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-center">
              <div className="mx-auto grid h-36 w-36 place-items-center border-4 border-slate-900 bg-white text-xs font-semibold text-slate-700">QR (simulated)</div>
              <p className="mt-3 text-xs text-slate-500">Scan token</p>
              <code className="break-all text-sm font-semibold text-navy-900">{qr.qrToken}</code>
            </div>
          )}
        </Card>

        <Card title="Scan QR code">
          <form onSubmit={scan} className="space-y-3">
            <Input label="QR token" required placeholder="RSV-XXXXXXXX-XXXXXX" value={scanToken} onChange={(e) => setScanToken(e.target.value)} />
            <Button type="submit">Check in with QR</Button>
          </form>
        </Card>
      </div>

      <Card title="My check-in history">
        {loading ? <Spinner /> : history.length === 0 ? <EmptyState title="No check-ins yet" /> : (
          <div className="space-y-2">
            {history.map((row) => (
              <div key={row.CheckInID} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{row.ResourceName} <span className="text-slate-400">({row.ReservationCode})</span></span>
                <span className="flex items-center gap-2 text-slate-500">
                  {new Date(row.StartDateTime).toLocaleString()}
                  <Badge tone={row.CheckInMethod === 'QR' ? 'blue' : 'slate'}>{row.CheckInMethod}</Badge>
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}