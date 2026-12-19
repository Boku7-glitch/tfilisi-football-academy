import Link from 'next/link';
import Image from 'next/image';

// Shown for any address that does not exist. Kept as a small Server Component on purpose:
// Next.js sends the root not-found with every route.
export default function NotFound() {
  return (
    <main className="flex-1 min-h-screen bg-[#061325] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="w-20 h-20 mx-auto rounded-full bg-white p-2 border-2 border-blue-200 shadow-md">
          <Image
            src="/logo/tfilisi-crest-navy.svg"
            width={96}
            height={96}
            alt="ტფილისის საფეხბურთო აკადემია"
            className="w-full h-full object-contain"
          />
        </div>
        <p className="text-5xl font-black text-blue-400">404</p>
        <h1 className="text-xl sm:text-2xl font-black">გვერდი ვერ მოიძებნა</h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          მისამართი, რომელსაც ეძებთ, არ არსებობს ან გადატანილია.
        </p>
        <Link
          href="/"
          className="inline-block px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase tracking-wider transition-colors"
        >
          მთავარ გვერდზე დაბრუნება
        </Link>
      </div>
    </main>
  );
}
