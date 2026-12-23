import type { LineaCalculada } from './calculo-de-lineas.js';

export type EstadoDeDescarga = 'no_aplica' | 'pendiente' | 'hecha' | 'revertida';

/** Las líneas que sacan existencia al vender: artículos y platillos por existencia; el combo, por sus componentes. */
/** Lo que de una línea importa para descargarla; una línea que sale de varios lotes va una vez por lote. */
export type LineaPorDescargar = Pick<
  LineaCalculada,
  'orden' | 'descarga' | 'articuloId' | 'loteId' | 'cantidad' | 'descripcion' | 'total'
>;

export const lineasConDescarga = <Linea extends Pick<LineaCalculada, 'descarga' | 'articuloId'>>(
  lineas: readonly Linea[],
): Linea[] => lineas.filter((linea) => linea.descarga === 'existencia' && linea.articuloId !== null);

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

/** La respuesta a «¿Volvió la mercadería?»; las causas solo cuentan si no volvió. */
export interface DestinoDeLaMercaderia {
  volvio: boolean;
  causa: CausaSinDevolucion | null;
  causaConcreta?: CausaConcreta | null;
}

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
 * Si la anulación devuelve la existencia al kardex: cuando volvió, o cuando nunca salió (error de registro). Una merma
 * o una salida especial sí salieron, así que la salida se queda en el kardex y no hay existencia fantasma (S-01).
 */
export const devuelveAlKardex = ({ volvio, causa }: DestinoDeLaMercaderia): boolean =>
  volvio || causa === 'error_de_registro';

/** Vencido es anterior a la fecha de la venta: el día del vencimiento todavía se vende; sin fecha no vence. */
export const estaVencido = (fechaDeVencimiento: string | null, fecha: string): boolean =>
  fechaDeVencimiento !== null && fechaDeVencimiento < fecha;

const AVISO_DE_SALIDA_SIN_CLASIFICAR =
  'La causa quedó anotada. La venta anulada todavía figura en Inventarios como salida por venta: mientras se clasifica, no registre otra salida por esa mercadería (se descontaría dos veces).';

/** El numeral del art. 3 de la Ley del IVA que le toca a cada hecho. */
const numeralDeIva = ({ causa, causaConcreta }: DestinoDeLaMercaderia): number => {
  if (causa === 'merma') return 7;
  return causaConcreta === 'retiro_del_dueno' ? 6 : 9;
};

const avisoDeIva = (destino: DestinoDeLaMercaderia): string =>
  `Según el régimen de IVA de la empresa, este hecho puede requerir factura (Ley del IVA art. 3, num. ${numeralDeIva(destino)}).`;

const AVISO_DE_PENDIENTE =
  'Parte de la mercadería nunca se descargó del kardex y no volvió: cuando ingrese su compra, registre en Inventarios la salida que corresponda.';
const AVISO_DE_PENDIENTE_CERRADO = 'Lo que estaba por descargar ya no se descargará.';

/** Lo que conviene advertir al anular una venta, según lo que ya salió del kardex y lo que estaba por salir. */
export function avisosDeLaMercaderia(
  destino: DestinoDeLaMercaderia,
  { hechas, pendientes }: { hechas: number; pendientes: number },
): string[] {
  if (devuelveAlKardex(destino)) return pendientes > 0 ? [AVISO_DE_PENDIENTE_CERRADO] : [];
  return [
    ...(hechas > 0 ? [AVISO_DE_SALIDA_SIN_CLASIFICAR] : []),
    avisoDeIva(destino),
    ...(pendientes > 0 ? [AVISO_DE_PENDIENTE] : []),
  ];
}
