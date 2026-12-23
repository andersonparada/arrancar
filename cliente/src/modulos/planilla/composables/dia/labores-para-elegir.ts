import type { FormaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';
import { tituloDeTarjeta } from './textos-del-dia';

const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Primero las que ya tienen precio y luego las que no, cada grupo por nombre. */
export function labores(formas: readonly FormaDeLaPantalla[], buscar: string) {
  const texto = normalizar(buscar.trim());
  const halladas = formas
    .filter((f) => normalizar(tituloDeTarjeta(f)).includes(texto))
    .sort((a, b) => tituloDeTarjeta(a).localeCompare(tituloDeTarjeta(b), 'es'));
  return [
    { titulo: 'Con precio', formas: halladas.filter((f) => f.tienePrecio) },
    { titulo: 'Falta el precio', formas: halladas.filter((f) => !f.tienePrecio) },
  ].filter((grupo) => grupo.formas.length);
}
