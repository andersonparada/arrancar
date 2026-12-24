import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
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
  /** El producto pactado en el contrato; manda sobre el de la renta anterior. */
  articuloDelContrato: string | null;
  confirmarArticuloDistinto: boolean;
  /**
   * El producto que el servidor pidió confirmar. Él cuenta también lo que anotaron los cierres, que la pantalla no ve.
   */
  articuloPorConfirmar: string | null;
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
  articuloDelContrato: null,
  confirmarArticuloDistinto: false,
  articuloPorConfirmar: null,
};

/** Los nombres de lo elegido, para decirlo con palabras en el resumen. */
export interface NombresDeLaRenta {
  ciclo: string;
  rubro: string;
  articulo: string;
  unidad: string;
}

/** El número que ve el operador, igual que en Parcelas: «3-2026» para el contrato 3 del año. */
export const numeroDeContrato = (contrato: Pick<ContratoParaRenta, 'anioDeNumero' | 'numero'>): string =>
  numeroConAnio(contrato.numero, contrato.anioDeNumero);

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

/** El precio anotado es de un producto: si se propone otro, no se arrastra. */
function productoPropuesto(previo: PrevioDeRenta, delContrato: string | null) {
  const articuloId = delContrato ?? previo.articuloId;
  return { articuloId, valorUnitario: articuloId === previo.articuloId ? previo.valorUnitario : '' };
}

/** La ventana de anotar la renta de un mes: con `especie_cantidad` ya trae la parte del mes de la cantidad pactada; con porcentaje se escribe la real. */
export function rentaNueva(contrato: ContratoParaRenta, mes: string, previo: PrevioDeRenta): EdicionDeRenta {
  const cantidad = contrato.formaDeRenta === 'especie_cantidad' ? (cantidadDelMes(contrato, mes) ?? '') : '';
  const destino = dependeDeLaCosecha(contrato) ? 'ciclo' : previo.destino;
  const { articuloId: articuloDelContrato } = contrato;
  return {
    ...{ abierta: true, contrato, ...previo, ...productoPropuesto(previo, articuloDelContrato) },
    ...{ destino, mes, cantidad, observaciones: '' },
    ...{ articuloAnterior: previo.articuloId, articuloDelContrato },
    ...{ confirmarArticuloDistinto: false, articuloPorConfirmar: null },
  };
}

/** El producto del contrato ya no está activo: se propone el de la última renta y no se compara con el pactado. */
export const sinElArticuloDelContrato = (edicion: EdicionDeRenta, previo: PrevioDeRenta): EdicionDeRenta => ({
  ...edicion,
  articuloId: previo.articuloId,
  valorUnitario: previo.valorUnitario,
});

/**
 * El producto elegido no es el del contrato (o, si no tiene, el de la última renta): hay que confirmarlo. El que ya se
 * entregó en la última renta no se vuelve a preguntar. Si el servidor pidió confirmarlo, manda él.
 */
export function articuloEsDistinto(edicion: EdicionDeRenta): boolean {
  const { articuloId, articuloAnterior, articuloDelContrato, articuloPorConfirmar } = edicion;
  if (articuloId !== null && articuloId === articuloPorConfirmar) return true;
  const esperado = articuloDelContrato ?? articuloAnterior;
  if (esperado === null || articuloId === null || articuloId === esperado) return false;
  return !(articuloDelContrato !== null && articuloId === articuloAnterior);
}

/** El servidor rechazó la renta porque falta confirmar el producto: se ofrece la confirmación. */
export function conArticuloPorConfirmar(edicion: EdicionDeRenta, error: unknown): EdicionDeRenta {
  if (!(error instanceof ErrorApi) || error.codigo !== 'articulo_de_renta_por_confirmar') return edicion;
  return { ...edicion, articuloPorConfirmar: edicion.articuloId, confirmarArticuloDistinto: false };
}

/** Por qué hay que confirmar el producto elegido. */
export function motivoDeConfirmar(edicion: EdicionDeRenta): string {
  const { articuloId, articuloDelContrato, articuloPorConfirmar } = edicion;
  if (articuloDelContrato !== null && articuloId !== articuloDelContrato)
    return 'No es el producto que dice el contrato.';
  return articuloId === articuloPorConfirmar
    ? 'No es el de la última renta anotada de este contrato.'
    : 'No es el de las rentas anteriores de este contrato.';
}

/** La unidad de la cantidad y del precio: la del contrato o, en porcentaje, la unidad en que se cuenta el producto. */
export function unidadDeLaRenta(edicion: EdicionDeRenta, unidadDelArticulo: string | null): string {
  const enPorcentaje = edicion.contrato?.formaDeRenta === 'especie_porcentaje';
  return (enPorcentaje ? unidadDelArticulo : edicion.contrato?.unidadDeEspecie) ?? 'unidades';
}

/** ¿Va a un ciclo? Siempre, si la renta depende de la cosecha: sin cosecha no hay renta, y la bolsa no se admite. */
const vaAUnCiclo = (edicion: EdicionDeRenta): boolean =>
  edicion.destino === 'ciclo' || (edicion.contrato !== null && dependeDeLaCosecha(edicion.contrato));

/** Lo que falta elegir del destino; `null` si ya está. */
function faltaDelDestino(edicion: EdicionDeRenta): string | null {
  if (!edicion.contrato || !edicion.mes) return 'Elija el mes de la renta.';
  if (vaAUnCiclo(edicion) && !edicion.cicloId) return 'Elija el ciclo al que se carga la renta.';
  return edicion.rubroId ? null : 'Elija el rubro (por ejemplo, Arrendamiento).';
}

/** Lo que falta elegir antes de las cifras; `null` si ya está. */
function faltaDeLoElegido(edicion: EdicionDeRenta): string | null {
  const faltaDestino = faltaDelDestino(edicion);
  if (faltaDestino) return faltaDestino;
  if (!edicion.articuloId) return 'Elija el producto con el que se paga la renta (el maíz, por ejemplo).';
  return articuloEsDistinto(edicion) && !edicion.confirmarArticuloDistinto
    ? 'Confirme que ahora se paga con otro producto.'
    : null;
}

/** Lo que falta o sobra en la cantidad y el valor; `null` si están bien. */
function faltaEnLasCifras(edicion: EdicionDeRenta): string | null {
  if (!(Number(edicion.cantidad) > 0) || montoEstimado(edicion.cantidad, '1') === null)
    return 'Escriba la cantidad entregada, mayor que cero y con hasta cuatro decimales.';
  const monto = montoEstimado(edicion.cantidad, edicion.valorUnitario);
  if (monto === null || !(Number(edicion.valorUnitario) > 0))
    return 'Escriba a cuánto se vendería hoy cada unidad, en quetzales, mayor que cero y con hasta seis decimales.';
  return Number(monto) > 0 ? null : 'Con esa cantidad y ese valor el costo sale en cero: revise las cifras.';
}

/** Lo que falta para poder anotar la renta, en palabras del operador; `null` si ya se puede. */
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
  return [
    `Se cargarán unos ${formatearMonto(monto)} (${edicion.cantidad} ${nombres.unidad} de ${nombres.articulo} al precio de venta de hoy)`,
    `${destino}, rubro ${nombres.rubro}, por ${nombreDelMes(edicion.mes)}.`,
    'Queda como deuda con el dueño de la tierra hasta que se le entregue el producto; no sale nada de la bodega todavía.',
  ].join(' ');
}

/** Lo que se le dice al operador antes de anular una renta anotada (sirve para la tarjeta de asignaciones). */
export const resumenDeRentaAnulada = (asignacion: Asignacion): string =>
  `La renta de ${asignacion.mes ? nombreDelMes(asignacion.mes) : 'ese mes'} por ${formatearMonto(asignacion.monto)} ` +
  'sale del costo y el mes se puede anotar de nuevo. No se borra: sigue en el historial con su motivo.';
