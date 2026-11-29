import { Link } from 'react-router-dom';

const links = [['landing', '/'], ['login', '/login'], ['Sign up', '/signup'], ['homepage', '/home']];
export default function Footer() {
  return (
    <footer className="footer-bg px-4 pb-44 pt-28 text-white">
      <div className="mx-auto max-w-page">
        <nav aria-label="Footer" className="flex flex-col gap-6 md:gap-8">
          {links.map(([label, to]) => (
            <Link key={label} to={to} className="w-fit font-head text-7xl leading-none hover:text-mist md:text-[7.5rem]">{label}</Link>))}
        </nav>
        <p className="mt-16 text-sm text-white/70">© {new Date().getFullYear()} TurnSavings. Save together, one turn at a time.</p>
      </div>
    </footer>
  );
}
