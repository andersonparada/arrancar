import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Especie } from '../especies';
import type { ManejoDeLote } from '../../servicios/lotes.api';
import { faltaDeLaParte, sinCabezasQueViajan, type EdicionDeCabezasQueViajan } from './traslado-de-cabezas';
import type { DatosDeTraslado } from '../../servicios/traslados.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { hayVariasFincas, type AnimalElegible } from './seleccion-de-animales';

/** Qué se mueve: animales elegidos uno por uno, o un lote completo. */
export type QueSeMueve = 'animales' | 'lote';

/** Lo que muestra el formulario de «Mover» mientras se llena. */
export interface EdicionDeTraslado {
  queSeMueve: QueSeMueve;
  loteId: string | null;
  animales: AnimalElegible[];
  fecha: string;
  localidadDeDestinoId: string | null;
  parcelaDeDestinoId: string | null;
  guiaDeMovilizacion: string;
  fechaDeLaGuia: string;
  transportista: string;
  placa: string;
  observaciones: string;
  /** Solo cuenta cuando el lote elegido se lleva por cabezas. */
  cabezas: EdicionDeCabezasQueViajan;
}

/** Un traslado nuevo, para hoy y sin nada elegido. */
export const edicionDeTrasladoNuevo = (hoy: string = hoyEnIso()): EdicionDeTraslado => ({
  queSeMueve: 'animales',
  loteId: null,
  animales: [],
  fecha: hoy,
  localidadDeDestinoId: null,
  parcelaDeDestinoId: null,
  guiaDeMovilizacion: '',
  fechaDeLaGuia: '',
  transportista: '',
  placa: '',
  observaciones: '',
  cabezas: sinCabezasQueViajan(),
});

/** El lote elegido, con lo que hace falta saber de él para mover a todos sus animales. */
export interface LoteParaMover {
  id: string;
  nombre: string;
  localidadId: string;
  cabezas: number;
  manejo?: ManejoDeLote;
  especie?: Especie;
}

/** El lote elegido, si se lleva por cabezas. */
export function loteDeCabezas<T extends LoteParaMover>(edicion: EdicionDeTraslado, lotes: readonly T[]): T | undefined {
  if (edicion.queSeMueve !== 'lote') return undefined;
  return lotes.find((lote) => lote.id === edicion.loteId && lote.manejo === 'por_cabezas');
}

/** La finca de la que salen los animales: la del lote, o la de los animales elegidos (nula si no hay o son de varias). */
export function fincaDeOrigen(edicion: EdicionDeTraslado, lotes: readonly LoteParaMover[]): string | null {
  if (edicion.queSeMueve === 'lote') return lotes.find((lote) => lote.id === edicion.loteId)?.localidadId ?? null;
  if (hayVariasFincas(edicion.animales)) return null;
  return edicion.animales[0]?.localidadId ?? null;
}

/** Si el traslado cruza de una finca a otra: ahí hace falta la guía de movilización. */
export const saleDeLaFinca = (origen: string | null, destino: string | null): boolean =>
  origen !== null && destino !== null && origen !== destino;

/** Cuántos animales se mueven: los elegidos, o las cabezas del lote. */
export function cantidadQueSeMueve(edicion: EdicionDeTraslado, lotes: readonly LoteParaMover[]): number {
  if (edicion.queSeMueve === 'animales') return edicion.animales.length;
  return lotes.find((lote) => lote.id === edicion.loteId)?.cabezas ?? 0;
}

/** Los datos del traslado listos para mandar: lo vacío va como `null`, y la guía solo si cruza de finca. */
export function datosDeTraslado(edicion: EdicionDeTraslado, cruzaDeFinca: boolean): DatosDeTraslado {
  const conLote = edicion.queSeMueve === 'lote';
  return {
    fecha: edicion.fecha,
    animalIds: conLote ? null : edicion.animales.map((animal) => animal.id),
    loteId: conLote ? edicion.loteId : null,
    localidadDeDestinoId: edicion.localidadDeDestinoId ?? '',
    parcelaDeDestinoId: edicion.parcelaDeDestinoId,
    guiaDeMovilizacion: cruzaDeFinca ? textoONulo(edicion.guiaDeMovilizacion) : null,
    fechaDeLaGuia: cruzaDeFinca ? textoONulo(edicion.fechaDeLaGuia) : null,
    transportista: cruzaDeFinca ? textoONulo(edicion.transportista) : null,
    placa: cruzaDeFinca ? textoONulo(edicion.placa) : null,
    observaciones: textoONulo(edicion.observaciones),
  };
}

/** Lo que falta elegir en lo que se mueve (el lote o los animales); `null` si ya está. */
function faltaLoQueSeMueve(edicion: EdicionDeTraslado, lotes: readonly LoteParaMover[]): string | null {
  if (edicion.queSeMueve === 'lote') {
    if (!edicion.loteId) return 'Elija el lote que se mueve.';
    return cantidadQueSeMueve(edicion, lotes) === 0 ? 'El lote no tiene animales.' : null;
  }
  if (!edicion.animales.length) return 'Marque al menos un animal.';
  return hayVariasFincas(edicion.animales)
    ? 'Los animales marcados están en fincas distintas: muévalos por separado, finca por finca.'
    : null;
}

/** Lo que falta del destino: la finca y, si la empresa lo pide, el potrero. */
function faltaElDestino(edicion: EdicionDeTraslado, potreroObligatorio: boolean): string | null {
  if (!edicion.localidadDeDestinoId) return 'Elija la finca de destino.';
  return potreroObligatorio && !edicion.parcelaDeDestinoId ? 'Elija el potrero de destino.' : null;
}

/** Con cabezas el destino es otra finca (sin potrero) y, si se va una parte, el lote que la recibe. */
function faltaDeCabezas(edicion: EdicionDeTraslado, origen: string) {
  if (!edicion.localidadDeDestinoId) return 'Elija la finca de destino.';
  if (edicion.localidadDeDestinoId === origen)
    return 'Elija otra finca: dentro de la misma se usa «Pasar cabezas» en la ficha del lote.';
  return faltaDeLaParte(edicion.cabezas);
}

/** Lo que falta para poder guardar, dicho como se corrige; `null` si ya se puede. */
export function queFalta(
  edicion: EdicionDeTraslado,
  lotes: readonly LoteParaMover[],
  potreroObligatorio = false,
): string | null {
  const conCabezas = loteDeCabezas(edicion, lotes);
  if (conCabezas) return faltaLoQueSeMueve(edicion, lotes) ?? faltaDeCabezas(edicion, conCabezas.localidadId);
  return faltaLoQueSeMueve(edicion, lotes) ?? faltaElDestino(edicion, potreroObligatorio);
}

/** Los nombres que el resumen de confirmación necesita, ya resueltos. */
export interface NombresDelTraslado {
  origen: string | null;
  destino: string;
  potrero: string | null;
  lote: string | null;
  fecha: string;
}

const cuantos = (cantidad: number): string => `${cantidad} ${cantidad === 1 ? 'animal' : 'animales'}`;

/** El resumen que se muestra antes de confirmar: qué se mueve, de dónde, a dónde y desde cuándo. */
export function resumenDelTraslado(cantidad: number, nombres: NombresDelTraslado, cruzaDeFinca: boolean): string {
  const que = nombres.lote ? `el lote «${nombres.lote}» (${cuantos(cantidad)})` : cuantos(cantidad);
  const desde = nombres.origen ? ` de «${nombres.origen}»` : '';
  const aDonde = nombres.potrero ? `«${nombres.destino}», potrero «${nombres.potrero}»` : `«${nombres.destino}»`;
  // Con lote se habla del lote (singular); sin él, de los animales.
  const [mueve, sale] = !nombres.lote && cantidad !== 1 ? ['moverán', 'Salen'] : ['moverá', 'Sale'];
  const base = `Se ${mueve} ${que}${desde} a ${aDonde}, desde el ${nombres.fecha}.`;
  return cruzaDeFinca
    ? `${base} ${sale} de una finca a otra: el sistema le recordará la guía de movilización si no la anota.`
    : base;
}
