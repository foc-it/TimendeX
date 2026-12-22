import { Github } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-200/80 py-10 text-sm text-slate-500 dark:border-white/8 dark:text-slate-400">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row">
        <div className="flex items-center gap-2.5">
          <img
            src="./assets/logo.png"
            alt="TimendeX"
            className="h-6 w-6 rounded-lg object-cover"
          />
          <span>
            <strong className="font-semibold text-slate-800 dark:text-slate-200">TimendeX</strong> by{' '}
            <a
              href="https://github.com/foc-it"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-600 hover:underline dark:text-emerald-400"
            >
              foc-it
            </a>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <a href="./Dashboard/" className="hover:text-slate-900 dark:hover:text-white">
            Web App
          </a>
          <Link to="/downloads" className="hover:text-slate-900 dark:hover:text-white">
            Downloads
          </Link>
          <Link to="/projects" className="hover:text-slate-900 dark:hover:text-white">
            Other Projects
          </Link>
          <a
            href="https://github.com/foc-it/timendex"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white"
          >
            <Github className="h-4 w-4" aria-hidden="true" />
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
