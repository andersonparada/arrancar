import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';

/** Adónde puede ir un activo que no es plantación: la bolsa común o un ciclo abierto de la localidad, por nombre. */
export function opcionesDeCiclosDeLaLocalidad(
  ciclos: CicloParaLabor[],
  localidadId: string | null,
): OpcionDeRegistro[] {
  const deLaLocalidad = ciclos
    .filter((ciclo) => ciclo.localidadId === localidadId)
    .map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}` }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: null, texto: 'Bolsa común de la localidad' }, ...deLaLocalidad];
}
