import Lobbies from './Lobbies';

// "View all lobby": same list as the user homepage, in admin mode (FINISHED tab, Edit / Delete on the details card)
export default function AdminLobbies() {
  return <section className="lobby-bg min-h-screen px-4 pb-40 pt-36"><div className="mx-auto max-w-page"><Lobbies admin /></div></section>;
}
