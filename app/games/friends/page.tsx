import FriendRoom from './room'

export const metadata = {
  title: 'Friendly Challenge | CricketIQ',
  description: 'Create a private cricket quiz room, invite friends, chat and compare scores.',
}

export default function Page() {
  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
    <header className="arena-hero premium-home-hero rounded-2xl p-5">
      <h1 className="text-3xl font-black">Friendly Challenge</h1>
      <p className="mt-2 text-ink-400">One room, the same questions, and a little friendly rivalry.</p>
    </header>
    <FriendRoom />
  </main>
}
