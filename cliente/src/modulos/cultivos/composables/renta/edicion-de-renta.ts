import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Asignacion, DatosDeRentaEnEspecie } from '../../servicios/asignaciones.api';
import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';
import { cantidadDelMes, dependeDeLaCosecha, nombreDelMes } from './meses-de-renta';

/** Lo escrito en la ventana de devengar la renta de un mes. */
export interface EdicionDeRenta {
  abierta: boolean;
  contrato: ContratoParaRenta | null;
  destino: 'ciclo' | 'bolsa';
  cicloId: string | null;
  rubroId: string | null;
  mes: string | null;
  cantidad: string;
  articuloId: string | null;
  valorUnitario: string;
  observaciones: string;
  /** El artículo de la renta vigente anterior del contrato; si el elegido es otro hay que confirmarlo. */
  articuloAnterior: string | null;
  confirmarArticuloDistinto: boolean;
}

/** Lo que se recuerda de la última renta del contrato para ofrecerlo de entrada. */
export type PrevioDeRenta = Pick<EdicionDeRenta, 'destino' | 'cicloId' | 'rubroId' | 'articuloId' | 'valorUnitario'>;

export const SIN_PREVIO: PrevioDeRenta = {
  destino: 'ciclo',
  cicloId: null,
  rubroId: null,
  articuloId: null,
  valorUnitario: '',
};

export const RENTA_CERRADA: EdicionDeRenta = {
  abierta: false,
  contrato: null,
  ...SIN_PREVIO,
  mes: null,
  cantidad: '',
  observaciones: '',
  articuloAnterior: null,
  confirmarArticuloDistinto: false,
};

/** Los nombres de lo elegido, para decirlo con palabras en el resumen. */
export interface NombresDeLaRenta {
  ciclo: string;
  rubro: string;
  articulo: string;
}

/** El número que ve el operador: «2026-3» para el contrato 3 del año. */
export const numeroDeContrato = (contrato: Pick<ContratoParaRenta, 'anioDeNumero' | 'numero'>): string =>
  `${contrato.anioDeNumero}-${contrato.numero}`;

/**
 * Lo mismo que el servidor: cantidad (hasta 4 decimales) × valor (hasta 6), en centavos y con la mitad hacia arriba.
 * Es solo la estimación que se muestra antes de guardar; el monto lo fija el servidor. `null` si algo no es válido.
 */
export function montoEstimado(cantidad: string, valorUnitario: string): string | null {
  const c = /^(\d+)(?:\.(\d{1,4}))?$/.exec(cantidad.trim());
  const v = /^(\d+)(?:\.(\d{1,6}))?$/.exec(valorUnitario.trim());
  if (!c || !v) return null;
  const enteroC = BigInt(c[1] + (c[2] ?? '').padEnd(4, '0'));
  const enteroV = BigInt(v[1] + (v[2] ?? '').padEnd(6, '0'));
  const centavos = (enteroC * enteroV + 50_000_000n) / 100_000_000n;
  const texto = centavos.toString().padStart(3, '0');
  return `${texto.slice(0, -2)}.${texto.slice(-2)}`;
}

/** La renta que más recientemente devengó el contrato y sigue vigente; de ella salen el destino, rubro y valor. */
export function previoDeRenta(contratoId: string, rentas: readonly Asignacion[]): PrevioDeRenta {
  const ultima = rentas
    .filter((r) => r.origen === 'renta_en_especie' && r.contratoId === contratoId && r.estado === 'vigente')
    .sort((a, b) => (b.mes ?? '').localeCompare(a.mes ?? ''))[0];
  if (!ultima) return { ...SIN_PREVIO };
  return {
    destino: ultima.cicloId ? 'ciclo' : 'bolsa',
    cicloId: ultima.cicloId,
    rubroId: ultima.rubroId,
    articuloId: ultima.articuloId,
    valorUnitario: ultima.valorUnitario ?? '',
  };
}

/** La ventana de devengar un mes: con `especie_cantidad` ya trae la parte del mes de la cantidad pactada; con porcentaje se escribe la real. */
export function rentaNueva(contrato: ContratoParaRenta, mes: string, previo: PrevioDeRenta): EdicionDeRenta {
  const cantidad = contrato.formaDeRenta === 'especie_cantidad' ? (cantidadDelMes(contrato, mes) ?? '') : '';
  const destino = dependeDeLaCosecha(contrato) ? 'ciclo' : previo.destino;
  const articuloAnterior = previo.articuloId;
  return {
    ...{ abierta: true, contrato, ...previo, destino, mes, cantidad, observaciones: '' },
    ...{ articuloAnterior, confirmarArticuloDistinto: false },
  };
}

/** El artículo elegido no es el de las rentas anteriores del contrato: hay que confirmarlo. */
export const articuloEsDistinto = (edicion: EdicionDeRenta): boolean =>
  edicion.articuloAnterior !== null && edicion.articuloId !== null && edicion.articuloId !== edicion.articuloAnterior;

/** ¿Va a un ciclo? Siempre, si la renta depende de la cosecha: sin cosecha no hay renta, y la bolsa no se admite. */
const vaAUnCiclo = (edicion: EdicionDeRenta): boolean =>
  edicion.destino === 'ciclo' || (edicion.contrato !== null && dependeDeLaCosecha(edicion.contrato));

/** Lo que falta elegir del destino; `null` si ya está. */
function faltaDelDestino(edicion: EdicionDeRenta): string | null {
  if (!edicion.contrato || !edicion.mes) return 'Elija el mes que se devenga.';
  if (vaAUnCiclo(edicion) && !edicion.cicloId) return 'Elija el ciclo al que se carga la renta.';
  return edicion.rubroId ? null : 'Elija el rubro (por ejemplo, Arrendamiento).';
}

/** Lo que falta elegir antes de las cifras; `null` si ya está. */
function faltaDeLoElegido(edicion: EdicionDeRenta): string | null {
  const faltaDestino = faltaDelDestino(edicion);
  if (faltaDestino) return faltaDestino;
  if (!edicion.articuloId) return 'Elija el artículo con el que se paga la renta (el maíz, por ejemplo).';
  return articuloEsDistinto(edicion) && !edicion.confirmarArticuloDistinto
    ? 'Confirme que el artículo es distinto al de las rentas anteriores de este contrato.'
    : null;
}

/** Lo que falta o sobra en la cantidad y el valor; `null` si están bien. */
function faltaEnLasCifras(edicion: EdicionDeRenta): string | null {
  if (!(Number(edicion.cantidad) > 0) || montoEstimado(edicion.cantidad, '1') === null)
    return 'Escriba la cantidad entregada, mayor que cero y con hasta cuatro decimales.';
  const monto = montoEstimado(edicion.cantidad, edicion.valorUnitario);
  if (monto === null || !(Number(edicion.valorUnitario) > 0))
    return 'Escriba el valor de mercado de una unidad en quetzales, mayor que cero y con hasta seis decimales.';
  return Number(monto) > 0 ? null : 'Con esa cantidad y ese valor el costo sale en cero: revise las cifras.';
}

/** Lo que falta para poder devengar, en palabras del operador; `null` si ya se puede. */
export const faltaParaDevengar = (edicion: EdicionDeRenta): string | null =>
  faltaDeLoElegido(edicion) ?? faltaEnLasCifras(edicion);

/** Lo que se manda de lo escrito: las cifras y el artículo, con su confirmación solo si de verdad cambió. */
function cifrasYArticulo(edicion: EdicionDeRenta) {
  return {
    cantidad: edicion.cantidad.trim(),
    articuloId: edicion.articuloId as string,
    valorUnitario: edicion.valorUnitario.trim(),
    confirmarArticuloDistinto: articuloEsDistinto(edicion) && edicion.confirmarArticuloDistinto,
    observaciones: edicion.observaciones.trim() || null,
  };
}

/** Lo que se manda al servidor; la bolsa común es la de la localidad del contrato. */
export function datosDeRenta(edicion: EdicionDeRenta): DatosDeRentaEnEspecie {
  const { contrato, rubroId, articuloId, mes } = edicion;
  if (!contrato || !rubroId || !articuloId || !mes) throw new Error('Falta elegir el contrato, mes, rubro y artículo.');
  const esCiclo = vaAUnCiclo(edicion);
  return {
    contratoId: contrato.id,
    cicloId: esCiclo ? edicion.cicloId : null,
    localidadId: esCiclo ? null : contrato.localidadId,
    rubroId,
    mes,
    ...cifrasYArticulo(edicion),
  };
}

/** Lo que se le dice al operador antes de devengar: cuánto sale, a dónde va y que no mueve inventario ni dinero. */
export function resumenAntesDeDevengar(edicion: EdicionDeRenta, nombres: NombresDeLaRenta): string {
  const monto = montoEstimado(edicion.cantidad, edicion.valorUnitario);
  if (!edicion.contrato || !edicion.mes || monto === null) return '';
  const destino = vaAUnCiclo(edicion) ? `al ciclo ${nombres.ciclo}` : 'a la bolsa común de la localidad';
  const unidad = edicion.contrato.unidadDeEspecie ? ` ${edicion.contrato.unidadDeEspecie}` : '';
  return [
    `Se cargarán unos ${formatearMonto(monto)} (${edicion.cantidad}${unidad} de ${nombres.articulo} a valor de mercado)`,
    `${destino}, rubro ${nombres.rubro}, por ${nombreDelMes(edicion.mes)}.`,
    'Queda como deuda con el dueño de la tierra hasta que se le entregue el producto; no sale nada de la bodega todavía.',
  ].join(' ');
}

/** Lo que se le dice al operador antes de anular una renta devengada (sirve para la tarjeta de asignaciones). */
export const resumenDeRentaAnulada = (asignacion: Asignacion): string =>
  `La renta de ${asignacion.mes ? nombreDelMes(asignacion.mes) : 'ese mes'} por ${formatearMonto(asignacion.monto)} ` +
  'sale del costo y el mes se puede devengar de nuevo. No se borra: sigue en el historial con su motivo.';
