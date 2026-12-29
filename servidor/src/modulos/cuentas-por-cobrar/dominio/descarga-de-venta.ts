import type { EleccionDeRenglon } from '../../core/contratos/produccion.contratos.js';
import type { LineaCalculada } from './calculo-de-lineas.js';
import { comoElecciones } from './opciones-de-linea.js';
import { renglonesPorLote } from './lotes-vencidos.js';

export type EstadoDeDescarga = 'no_aplica' | 'pendiente' | 'hecha' | 'revertida';

type DatosDeDescarga = Pick<LineaCalculada, 'orden' | 'descarga' | 'articuloId' | 'cantidad' | 'descripcion' | 'total'>;

/** Lo que de una línea importa para descargarla; una línea que sale de varios lotes va una vez por lote. */
export interface LineaPorDescargar extends DatosDeDescarga {
  loteId: string | null;
  /** La línea de la venta, que el movimiento del kardex recuerda. */
  lineaId?: string;
  /** «El lote no está en la lista»: queda por descargar y el lote se elige después. */
  lotePorRegistrar?: boolean;
  /** Lo elegido de lo que se hace al momento; sin la lista nadie pudo preguntar (un pedido que se entrega). */
  elecciones?: EleccionDeRenglon[] | undefined;
}

/** Los renglones con que sale una línea ya calculada: uno por lote elegido. */
export function renglonesDeLinea(
  linea: DatosDeDescarga & Pick<LineaCalculada, 'lotes' | 'lotePorRegistrar' | 'opciones'>,
  lineaId?: string,
): LineaPorDescargar[] {
  const { orden, descarga, articuloId, descripcion, total, lotes, lotePorRegistrar } = linea;
  const datos = {
    ...{ orden, descarga, articuloId, descripcion, total, lotePorRegistrar },
    ...(lineaId ? { lineaId } : {}),
    ...(linea.opciones ? { elecciones: comoElecciones(linea.opciones) } : {}),
  };
  return renglonesPorLote(linea.cantidad, lotes).map((renglon) => ({ ...datos, ...renglon }));
}

/**
 * Las líneas que sacan existencia al vender: artículos y platillos, por existencia o por su receta; el combo, por sus
 * componentes. La de receta saca sus ingredientes, no su artículo.
 */
export const lineasConDescarga = <Linea extends Pick<LineaCalculada, 'descarga' | 'articuloId'>>(
  lineas: readonly Linea[],
): Linea[] => lineas.filter((linea) => linea.descarga !== 'ninguna' && linea.articuloId !== null);

/** Por qué no volvió la mercadería de una venta que se anula (§11.2). */
export const CAUSAS_SIN_DEVOLUCION = ['error_de_registro', 'merma', 'salida_especial'] as const;
export type CausaSinDevolucion = (typeof CAUSAS_SIN_DEVOLUCION)[number];

/** La causa concreta de una merma; sin decir nada, ninguna de las que la ley exceptúa. */
export const CAUSAS_DE_MERMA = [
  'perecedero_o_vencimiento',
  'caso_fortuito',
  'robo_o_hurto',
  'sin_causa_exceptuada',
] as const;
/** La causa concreta de una salida especial: no tiene predeterminada. */
export const CAUSAS_DE_SALIDA_ESPECIAL = ['retiro_del_dueno', 'donacion', 'muestra'] as const;
export const CAUSAS_CONCRETAS = [...CAUSAS_DE_MERMA, ...CAUSAS_DE_SALIDA_ESPECIAL] as const;
export type CausaConcreta = (typeof CAUSAS_CONCRETAS)[number];

/** Qué se guarda de lo que pasó con la mercadería de una venta anulada: `volvio` o la causa por la que no volvió. */
export const DESTINOS_DE_LA_MERCADERIA = ['volvio', ...CAUSAS_SIN_DEVOLUCION] as const;
export type DestinoGuardado = (typeof DESTINOS_DE_LA_MERCADERIA)[number];

/** La respuesta a «¿Volvió la mercadería?»; las causas solo cuentan si no volvió. */
export interface DestinoDeLaMercaderia {
  volvio: boolean;
  causa: CausaSinDevolucion | null;
  causaConcreta?: CausaConcreta | null;
  /** En una merma, la de los ingredientes que no llevan la de arriba (lo preparado al vender, PRO-4). */
  causasPorArticulo?: CausaDeUnArticulo[];
}

export interface CausaDeUnArticulo {
  articuloId: string;
  causa: (typeof CAUSAS_DE_MERMA)[number];
}

/** La respuesta como llega al anular, con el soporte de la merma o de la salida especial (VCJ-4j). */
export interface MercaderiaDeAnulacion extends DestinoDeLaMercaderia {
  soporteNumero?: string | null;
  /** Subido antes; solo vale con su número. */
  soporteArchivoId?: string | null;
  /** Obligatorio en la salida especial: acta de donación, retiro autorizado… */
  soporte?: string | null;
  entregadoA?: string | null;
}

/** Una merma o una salida especial: la salida por venta se reemplaza en Inventarios por su documento. */
export interface Reclasificacion {
  causa: 'merma' | 'salida_especial';
  causaConcreta: CausaConcreta;
  causasPorArticulo?: CausaDeUnArticulo[];
}

/** Nula si la respuesta está incompleta, si volvió o si nunca salió. */
export function reclasificacionDe(pedido: DestinoDeLaMercaderia | null): Reclasificacion | null {
  const destino = destinoCompleto(pedido);
  if (!destino || destino.causa === null || destino.causa === 'error_de_registro') return null;
  const porArticulo = destino.causa === 'merma' ? (pedido?.causasPorArticulo ?? []) : [];
  return {
    ...{ causa: destino.causa, causaConcreta: destino.causaConcreta! },
    ...(porArticulo.length > 0 && { causasPorArticulo: porArticulo }),
  };
}

/** Las dos columnas de la venta; nulas sin mercadería. */
export const destinoParaGuardar = (destino: DestinoDeLaMercaderia | null) => ({
  destinoDeLaMercaderia: destino && (destino.volvio ? ('volvio' as const) : destino.causa),
  causaDelDestino: destino?.causaConcreta ?? null,
});

const respuesta = (volvio: boolean, causa: CausaSinDevolucion | null, causaConcreta: CausaConcreta | null = null) => ({
  volvio,
  causa,
  causaConcreta,
});

const esDe = (causas: readonly CausaConcreta[], causa: CausaConcreta | null): CausaConcreta | null =>
  causa && causas.includes(causa) ? causa : null;

const concretaDe = (causa: 'merma' | 'salida_especial', dicha: CausaConcreta | null): CausaConcreta | null =>
  causa === 'merma' ? esDe(CAUSAS_DE_MERMA, dicha ?? 'sin_causa_exceptuada') : esDe(CAUSAS_DE_SALIDA_ESPECIAL, dicha);

/** La respuesta tal como se guarda; `null` si le falta algo. */
export function destinoCompleto(pedido: DestinoDeLaMercaderia | null): DestinoDeLaMercaderia | null {
  if (!pedido) return null;
  const { volvio, causa, causaConcreta = null } = pedido;
  if (volvio) return respuesta(true, null);
  if (!causa) return null;
  if (causa === 'error_de_registro') return respuesta(false, causa);
  const concreta = concretaDe(causa, causaConcreta);
  return concreta ? respuesta(false, causa, concreta) : null;
}

/**
 * Si la anulación solo devuelve la existencia al kardex: cuando volvió, o cuando nunca salió (error de registro). Una
 * merma o una salida especial sí salieron, así que la salida por venta se reemplaza por su documento (S-01).
 */
export const devuelveAlKardex = ({ volvio, causa }: DestinoDeLaMercaderia): boolean =>
  volvio || causa === 'error_de_registro';

/** Vencido es anterior a la fecha de la venta: el día del vencimiento todavía se vende; sin fecha no vence. */
export const estaVencido = (fechaDeVencimiento: string | null, fecha: string): boolean =>
  fechaDeVencimiento !== null && fechaDeVencimiento < fecha;

/** Solo cuando nada había salido del kardex y por eso no hubo documento que dijera si la requiere. */
const AVISO_DE_IVA = 'Según el régimen de IVA de la empresa, este hecho puede requerir factura.';

const AVISO_DE_PENDIENTE =
  'Parte de la mercadería nunca se descargó del kardex y no volvió: cuando ingrese su compra, registre en Inventarios la salida que corresponda.';
const AVISO_DE_PENDIENTE_CERRADO = 'Lo que estaba por descargar ya no se descargará.';

/** Lo que conviene advertir al anular sobre lo que estaba por salir y sobre lo que no dejó documento. */
export function avisosDeLaMercaderia(
  destino: DestinoDeLaMercaderia,
  { hechas, pendientes }: { hechas: number; pendientes: number },
): string[] {
  const reclasificacion = reclasificacionDe(destino);
  if (!reclasificacion) return pendientes > 0 && devuelveAlKardex(destino) ? [AVISO_DE_PENDIENTE_CERRADO] : [];
  return [...(hechas > 0 ? [] : [AVISO_DE_IVA]), ...(pendientes > 0 ? [AVISO_DE_PENDIENTE] : [])];
}
