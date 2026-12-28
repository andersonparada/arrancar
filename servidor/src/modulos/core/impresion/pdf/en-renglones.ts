/** Cuánto mide un texto en la letra con que se va a dibujar. */
type Medir = (texto: string) => number;

/** Parte por letras una palabra más ancha que la columna. */
function enTrozos(palabra: string, ancho: number, medir: Medir): string[] {
  const trozos: string[] = [];
  for (const letra of palabra) {
    const junto = `${trozos.at(-1) ?? ''}${letra}`;
    if (trozos.length > 0 && medir(junto) <= ancho) trozos[trozos.length - 1] = junto;
    else trozos.push(letra);
  }
  return trozos;
}

/** Todo el texto en los renglones que haga falta para caber en `ancho`, sin cortar palabras que sí quepan. */
export function enRenglones(texto: string, ancho: number, medir: Medir): string[] {
  const renglones: string[] = [];
  const palabras = texto.split(' ').flatMap((p) => (medir(p) <= ancho ? [p] : enTrozos(p, ancho, medir)));
  for (const palabra of palabras) {
    const junto = renglones.length === 0 ? palabra : `${renglones.at(-1)} ${palabra}`;
    if (renglones.length > 0 && medir(junto) <= ancho) renglones[renglones.length - 1] = junto;
    else renglones.push(palabra);
  }
  return renglones;
}
