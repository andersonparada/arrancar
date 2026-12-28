import type { FichaDeAnimal, Propiedad } from '../../servicios/animales.api';
import type { LoteEnLista } from '../../servicios/lotes.api';
import type { EdicionDeLote } from '../lotes/edicion-de-lote';
import { lotesPorCabezas, mismoDueno } from '../cabezas/lotes-por-cabezas';

/** La finca de la cerda y de quién es: el lote de sus lechones tiene que coincidir. */
export interface FincaYDueno {
  localidadId: string;
  propiedad: string;
  propietarioId: string | null;
  propietario: string | null;
  porcentajePropio: string | null;
}

/** Los lotes de cerdos por cabezas abiertos que pueden recibir la camada de la cerda, por nombre. */
export const lotesParaLaCamada = (cerda: FincaYDueno, lotes: readonly LoteEnLista[]): LoteEnLista[] =>
  lotesPorCabezas(lotes).filter(
    (lote) => lote.especie === 'porcino' && lote.localidadId === cerda.localidadId && mismoDueno(lote, cerda),
  );

/** La finca y el dueño de hoy de una cerda, según su ficha. */
export function fincaYDuenoDeLaFicha(ficha: FichaDeAnimal): FincaYDueno & { fincaNombre: string } {
  const vigente = ficha.propiedades.find((periodo) => periodo.hasta === null);
  return {
    localidadId: ficha.localidadId,
    fincaNombre: ficha.localidadNombre,
    propiedad: ficha.propiedad,
    propietarioId: vigente?.propietarioId ?? null,
    propietario: vigente?.propietario ?? ficha.propietario,
    porcentajePropio: ficha.porcentajePropio,
  };
}

/** El lote que no hay que preguntar: el único que hay. */
export const loteUnico = (lotes: readonly { id: string }[]): string | null =>
  lotes.length === 1 ? lotes[0]!.id : null;

/** El lote que se deja elegido para los lechones: el único que hay, salvo que sea de engorde. */
export function loteDeLechonesPropuesto(lotes: readonly LoteEnLista[]): string | null {
  return lotes[0]?.finalidad === 'engorde' ? null : loteUnico(lotes);
}

/** Lo que propone el formulario de un lote nuevo para recibir una camada. */
export function sugerenciaDeLote(rotulo: string, fecha: string): { codigo: string; nombre: string } {
  const dia = fecha.slice(2).replaceAll('-', '');
  return { codigo: `${rotulo.slice(0, 13)}-${dia}`, nombre: `Camada ${rotulo}` };
}

/** El formulario de un lote nuevo para los lechones: de cerdos, por cabezas, en la finca y del dueño de la cerda. */
export function loteParaLosLechones(cerda: FincaYDueno, rotulo: string, fecha: string): Partial<EdicionDeLote> {
  return {
    ...sugerenciaDeLote(rotulo, fecha),
    especie: 'porcino',
    finalidad: 'cria',
    manejo: 'por_cabezas',
    fechaDeInicio: fecha,
    localidadId: cerda.localidadId,
    propiedad: cerda.propiedad as Propiedad,
    propietarioId: cerda.propietarioId,
    propietario: cerda.propietarioId ? '' : (cerda.propietario ?? ''),
    porcentajePropio: cerda.porcentajePropio ?? '',
  };
}

/** La finca y el dueño que tiene un lote: un lote nuevo para su camada se le parece. */
export const fincaYDuenoDelLote = (lote: LoteEnLista): FincaYDueno => ({
  localidadId: lote.localidadId,
  propiedad: lote.propiedad ?? 'propio',
  propietarioId: lote.propietarioId ?? null,
  propietario: lote.propietario ?? null,
  porcentajePropio: lote.porcentajePropio ?? null,
});
