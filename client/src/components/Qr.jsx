import { QRCodeSVG } from 'qrcode.react';
export default function Qr({ value = 'turnsavings', size = 200 }) {
  return <div className="inline-block bg-white p-2"><QRCodeSVG value={value} size={size} /></div>;
}
