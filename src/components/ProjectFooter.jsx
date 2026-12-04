export default function ProjectFooter() {
  return (
    <footer className="w-full py-6 mt-auto text-center border-t border-neutral-800/40">
      <p className="text-xs tracking-wide text-neutral-500 font-light select-none">
        A project by{' '}
        <a
          href="https://kuttiyil.net"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-neutral-400 hover:text-[#aac7ff] transition-colors duration-200 underline underline-offset-4 decoration-neutral-700 hover:decoration-[#aac7ff]/50"
        >
          Thomas Kuttiyil Oommen
        </a>
      </p>
    </footer>
  );
}
