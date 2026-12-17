import { useEffect, useState } from 'preact/hooks';

/** Routage par ancre (#/...) : fonctionne sur GitHub Pages et hors ligne sans configuration serveur. */
export function cheminActuel(): string {
  const h = location.hash.replace(/^#/, '');
  return h.startsWith('/') ? h : '/';
}

export function useChemin(): string {
  const [chemin, setChemin] = useState(cheminActuel());
  useEffect(() => {
    const maj = () => {
      setChemin(cheminActuel());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', maj);
    return () => window.removeEventListener('hashchange', maj);
  }, []);
  return chemin;
}
