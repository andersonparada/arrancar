import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora } from '@/modulos/core/utilidades/formato';
import type {
  ClaseDeDiferencia,
  Conteo,
  EstadoDeConteo,
  FaltanteDelConteo,
  FichaDeConteo,
} from '../../servicios/conteos.api';
import { rotuloDeAnimalEnManga } from '../pesos/captura-de-manga';
import { NOMBRES_DE_ALCANCE } from './alcance-de-conteo';
import { resumenDeLasLineas } from './edicion-de-lineas';

export const NOMBRES_DE_ESTADO_DE_CONTEO: Record<EstadoDeConteo, string> = {
  abierto: 'Abierto',
  cerrado: 'Cerrado',
  anulado: 'Anulado',
};

export const OPCIONES_DE_ESTADO_DE_CONTEO: { valor: EstadoDeConteo | null; texto: string }[] = [
  { valor: null, texto: 'Todos' },
  { valor: 'abierto', texto: NOMBRES_DE_ESTADO_DE_CONTEO.abierto },
  { valor: 'cerrado', texto: NOMBRES_DE_ESTADO_DE_CONTEO.cerrado },
  { valor: 'anulado', texto: NOMBRES_DE_ESTADO_DE_CONTEO.anulado },
];

export const NOMBRES_DE_CLASE: Record<ClaseDeDiferencia, string> = {
  cuadra: 'Cuadra',
  faltante: 'Faltan',
  sobrante: 'Sobran',
};

/** El título de un conteo en listas y fichas. */
export const tituloDeConteo = (conteo: Pick<Conteo, 'localidadNombre' | 'fecha'>): string =>
  `${conteo.localidadNombre} · ${formatearFecha(conteo.fecha)}`;

/** La diferencia con su signo: «+2», «-3» o «0». */
export const textoDeDiferencia = (diferencia: number): string => (diferencia > 0 ? `+${diferencia}` : `${diferencia}`);

/** «Faltan 3», «Sobran 2» o «Cuadra»: la palabra ya dice el signo. */
export const rotuloDeDiferencia = (clase: ClaseDeDiferencia, diferencia: number): string =>
  clase === 'cuadra' ? NOMBRES_DE_CLASE.cuadra : `${NOMBRES_DE_CLASE[clase]} ${Math.abs(diferencia)}`;

/** Los datos de un conteo para su tarjeta o su ficha; el motivo solo si se anuló. */
export function detallesDeConteo(conteo: Conteo | FichaDeConteo): DetalleDeRegistro[] {
  const base: DetalleDeRegistro[] = [
    { etiqueta: 'Finca', valor: conteo.localidadNombre },
    { etiqueta: 'Fecha', valor: formatearFecha(conteo.fecha) },
    { etiqueta: 'Cómo se cuenta', valor: NOMBRES_DE_ALCANCE[conteo.alcance] },
    { etiqueta: 'Responsable', valor: conteo.responsable },
  ];
  if ('totalContadas' in conteo) base.push({ etiqueta: 'Cabezas contadas', valor: String(conteo.totalContadas) });
  if ('animalesContados' in conteo && conteo.animalesContados > 0)
    base.push({ etiqueta: 'Animales vistos por arete', valor: String(conteo.animalesContados) });
  if (conteo.cerradoEn) base.push({ etiqueta: 'Cerrado', valor: formatearFechaHora(conteo.cerradoEn) });
  if (conteo.observaciones) base.push({ etiqueta: 'Observaciones', valor: conteo.observaciones, largo: true });
  if (conteo.estado === 'anulado' && conteo.motivoDeAnulacion)
    base.push({ etiqueta: 'Motivo de la anulación', valor: conteo.motivoDeAnulacion, largo: true });
  return base;
}

/** El resumen del cierre en una frase, dicho con palabras de finca. */
export function resumenDeDiferencia(
  totalContadas: number,
  totalEnSistema: number | null,
  lineas: readonly { diferencia: number | null }[] = [],
): string {
  if (totalEnSistema === null) return '';
  const diferencia = totalContadas - totalEnSistema;
  // Lo que sobra en un corte puede tapar lo que falta en otro.
  if (diferencia === 0 && lineas.some((linea) => linea.diferencia))
    return `El total coincide (${totalContadas} cabezas), pero hay faltantes y sobrantes que se compensan: revise cada renglón.`;
  if (diferencia === 0) return `Cuadra: se contaron ${totalContadas} cabezas y el sistema tenía ${totalEnSistema}.`;
  const cuantas = Math.abs(diferencia);
  const que = diferencia < 0 ? 'faltan' : 'sobran';
  return `Se contaron ${totalContadas} cabezas y el sistema tenía ${totalEnSistema}: ${que} ${cuantas}.`;
}

/** Lo que falta para poder cerrar, dicho como instrucción; vacío si ya se puede. */
export function queFaltaParaCerrar(sinGuardar: boolean, lineasGuardadas: number): string {
  if (sinGuardar) return 'Guarde lo contado para poder cerrar el conteo.';
  return lineasGuardadas > 0 ? '' : 'Escriba lo contado por categoría para poder cerrar el conteo.';
}

/** Lo que va a pasar al cerrar, para confirmarlo. */
export function mensajeDeCierre(ficha: FichaDeConteo): string {
  const porPotrero =
    ficha.alcance === 'potrero'
      ? ' Se comparan los potreros contados y «Sin potrero» (con 0 si nadie lo contó); los demás potreros no.'
      : '';
  return (
    `${tituloDeConteo(ficha)}: ${resumenDeLasLineas(ficha.lineas)}. Al cerrar se compara con las cabezas que el ` +
    `sistema tenía en la finca ese día y ya no se podrá cambiar lo contado (solo anular el conteo).${porPotrero} ` +
    'El conteo no da de alta ni de baja animales por sí solo.'
  );
}

/** Cómo se nombra un animal que faltó: su arete y, si tiene, su nombre. */
export const rotuloDeFaltante = (animal: FaltanteDelConteo): string =>
  rotuloDeAnimalEnManga({ ...animal, id: animal.animalId });
