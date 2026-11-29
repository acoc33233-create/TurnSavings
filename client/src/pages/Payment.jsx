import { Link, useSearchParams } from 'react-router-dom';
// HitPay redirects here with ?status=completed (or another status) after checkout.
export default function Payment() {
  const ok = useSearchParams()[0].get('status') === 'completed';
  return (
    <div className="page-bg flex items-center justify-center p-6">
      <div className="max-w-md rounded-[2rem] bg-white/80 p-10 text-center shadow-xl">
        <p className="text-6xl">{ok ? '✅' : '❌'}</p>
        <h1 className="mt-4 font-head text-5xl text-deep">{ok ? 'Payment received' : 'Payment not completed'}</h1>
        <p className="mt-3">{ok ? 'Head back to TurnSavings. Your lobby will update in a few seconds.' : 'No money was charged. Return to TurnSavings and try joining again.'}</p>
        <Link to="/home" className="btn mt-6 inline-block">Back to TurnSavings</Link>
      </div>
    </div>
  );
}
