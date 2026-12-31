import { NoesisPersistentWorkspace } from './noesis-persistent-workspace';
import './startup.css';
import '../globals.css';
import '../prototype-skin.css';
import '../tokens.css';
import '../record.css';
import '../motion.css';
/* Last, and its selectors also outrank the files above, so an opt-in kit wins
   wherever the bundler places it. Inert without data-theme-kit on <html>. */
import '../theme-kit.css';
import '../look.css';
import '../profile.css';
import '../rail.css';

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <NoesisPersistentWorkspace>{children}</NoesisPersistentWorkspace>;
}
