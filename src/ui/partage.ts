/** Transmet un fichier par la feuille de partage si possible, sinon le télécharge. */
export async function transmettre(f: File): Promise<'partage' | 'telecharge' | 'annule'> {
  if (navigator.canShare?.({ files: [f] })) {
    try {
      await navigator.share({ files: [f] });
      return 'partage';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'annule';
      throw e;
    }
  }
  const url = URL.createObjectURL(f);
  const a = document.createElement('a');
  a.href = url;
  a.download = f.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'telecharge';
}
