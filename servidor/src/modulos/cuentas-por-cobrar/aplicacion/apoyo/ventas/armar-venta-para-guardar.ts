import { randomUUID } from 'node:crypto';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { LineaCalculada } from '../../../dominio/calculo-de-lineas.js';
import type { NumeroAsignado } from '../../../../core/compartido/aplicacion/correlativos.js';
import { numeroImpreso } from '../../../dominio/numero-impreso.js';
import type { DescargaHecha } from './descarga-de-venta.js';
import type { LineaParaGuardar, LoteParaGuardar, VentaParaGuardar } from '../../puertos/puertos-de-ventas.js';
import type { EntradaDeVenta, VentaPreparada } from './venta-preparada.js';

/** Todo lo que hace falta para armar la venta que se guarda, menos su número. */
export interface DatosDeLaVenta {
  entrada: EntradaDeVenta;
  preparada: VentaPreparada;
  hashDelContenido: string;
  vendidaEn: Date;
  /** La identifica ante Inventarios antes de guardarse. */
  ventaId: string;
  descarga: DescargaHecha;
  /** El id de cada línea por su orden: Inventarios lo necesita antes de guardar la venta. */
  idsDeLineas: ReadonlyMap<number, string>;
}

export const idsPara = (lineas: readonly Pick<LineaCalculada, 'orden'>[]): ReadonlyMap<number, string> =>
  new Map(lineas.map((linea) => [linea.orden, randomUUID()]));

export type DatosParaArmar = DatosDeLaVenta & {
  numeracion: { id: string; prefijo: string; asignado: NumeroAsignado };
};

/** Lo que distingue una venta de control de una formal: su número, su clase y su factura. */
export type NumeroYClase = Pick<
  VentaParaGuardar,
  | 'clase'
  | 'estadoFiscal'
  | 'certificacionId'
  | 'cargoId'
  | 'numeracionId'
  | 'numero'
  | 'anioDeNumero'
  | 'numeroImpreso'
>;

/** Quién dejó bajar el precio de una línea: como con el descuento. Un producto sin precio siempre pide autorización. */
function rebajaAutorizadaPor(linea: PrecioDeLaLinea, { entrada, preparada }: DatosDeLaVenta): string | null {
  const { precioDeReferencia: referencia, precioUnitario } = linea;
  if (referencia === null) return null;
  const sinPrecio = aCentavos(referencia) === 0;
  if (!sinPrecio && aCentavos(precioUnitario) >= aCentavos(referencia)) return null;
  const autorizado = preparada.descuentoAutorizado;
  return linea.rebajaSobreElTope && autorizado ? autorizado.usuarioId : entrada.operador.usuarioId;
}

/** Quién dio el descuento de una línea: el autorizado si pasa del tope sin permiso; si no, quien vende. */
function descuentoDadoPor(
  linea: Omit<LineaCalculada, 'lotes' | 'lotePorRegistrar'>,
  { entrada, preparada }: DatosDeLaVenta,
): string | null {
  if (linea.descuento === '0.00') return null;
  const autorizado = preparada.descuentoAutorizado;
  return linea.descuentoSobreElTope && autorizado ? autorizado.usuarioId : entrada.operador.usuarioId;
}

type PrecioDeLaLinea = Pick<LineaCalculada, 'precioDeReferencia' | 'precioUnitario' | 'rebajaSobreElTope'>;

function lineasParaGuardar(datos: DatosDeLaVenta, ids: ReadonlyMap<number, string>): LineaParaGuardar[] {
  return datos.preparada.calculo.lineas.map(({ lotes: _lotes, lotePorRegistrar: _porRegistrar, ...linea }) => ({
    ...linea,
    rebajaAutorizadaPor: rebajaAutorizadaPor(linea, datos),
    documentoDeInventarioId: datos.descarga.lineas.get(linea.orden)?.documentoId ?? null,
    estadoDeDescarga: datos.descarga.lineas.get(linea.orden)?.estado ?? 'no_aplica',
    costoAlRegistrar: datos.descarga.lineas.get(linea.orden)?.costo ?? null,
    id: ids.get(linea.orden)!,
    lineaDeComboId: linea.ordenDelCombo === null ? null : ids.get(linea.ordenDelCombo)!,
    descuentoDadoPor: descuentoDadoPor(linea, datos),
  }));
}

/** El lote elegido de cada línea entregada, aunque quede por descargar; un pedido lo elige al entregarse. */
function lotesParaGuardar({ preparada }: DatosDeLaVenta, ids: ReadonlyMap<number, string>): LoteParaGuardar[] {
  if (preparada.entrega !== 'entregada') return [];
  return preparada.calculo.lineas.flatMap(({ orden, lotes }) =>
    lotes.map(({ loteId, cantidad }) => ({ lineaId: ids.get(orden)!, loteId, cantidad })),
  );
}

/** Lo que la venta recuerda de la forma y de la empresa al venderse; la venta nunca relee la forma (§3.6). */
function fotoFiscal({ forma, inscrita, retrofecha, fiscal }: VentaPreparada): Record<string, unknown> {
  return {
    forma: {
      id: forma.id.valor,
      nombre: forma.nombre,
      clase: 'control',
      tituloDelComprobante: forma.tituloDelComprobante,
      plantilla: forma.plantilla,
    },
    empresa: { nit: fiscal.nit, nombre: fiscal.nombre },
    inscrita,
    retrofechada: retrofecha !== null,
  };
}

/** Las cifras de la venta, ya redondeadas a centavos. */
function importes({ calculo }: VentaPreparada) {
  return {
    subtotal: deCentavos(calculo.subtotalEnCentavos),
    descuento: deCentavos(calculo.descuentoEnCentavos),
    total: deCentavos(calculo.totalEnCentavos),
  };
}

/** El número que la venta recibió de su numeración, y cómo se imprime. */
function numeroDeLaVenta({ numeracion }: DatosParaArmar) {
  const { numero, anio } = numeracion.asignado;
  return {
    numeracionId: numeracion.id,
    numero,
    anioDeNumero: anio,
    numeroImpreso: numeroImpreso(numeracion.prefijo, { numero, anio }),
  };
}

/** Quién, dónde y cuándo: la caja, el turno, la forma, el cliente y las fechas. */
function contextoDeLaVenta({ entrada, preparada, vendidaEn }: DatosDeLaVenta) {
  const { caja, cliente } = preparada;
  return {
    empresaId: entrada.operador.empresaId,
    cajaId: caja.id.valor,
    turnoId: preparada.turnoId,
    claseDeCaja: caja.esDirecta ? ('directa' as const) : ('con_turno' as const),
    formaId: preparada.forma.id.valor,
    clienteId: cliente.id,
    nombreDelCliente: cliente.nombre,
    vendidaEn,
    fecha: preparada.fecha.fecha,
    condicion: preparada.condicion,
    entrega: preparada.entrega,
    entregadaEn: preparada.entrega === 'entregada' ? vendidaEn : null,
    fechaDeEntrega: preparada.entrega === 'entregada' ? preparada.fecha.fecha : null,
    vendidaPor: entrada.operador.usuarioId,
  };
}

/** Todo de la venta menos su número y su clase. */
export function armarVentaSinNumero(datos: DatosDeLaVenta): Omit<VentaParaGuardar, keyof NumeroYClase> {
  const { entrada, preparada, hashDelContenido } = datos;
  const ids = datos.idsDeLineas;
  return {
    id: datos.ventaId,
    documentoDeInventarioId: datos.descarga.documentoId,
    costoAlRegistrar: datos.descarga.costo,
    claveDeIdempotencia: entrada.solicitud.claveDeIdempotencia,
    hashDelContenido,
    ...contextoDeLaVenta(datos),
    ...importes(preparada),
    inscritaAlVender: preparada.inscrita,
    regimenIva: preparada.fiscal.regimenIva,
    regimenIsr: preparada.fiscal.regimenIsr,
    motivoDeControl: preparada.motivo.motivo,
    motivoDeControlTexto: preparada.motivo.texto,
    fotoFiscal: fotoFiscal(preparada),
    lineas: lineasParaGuardar(datos, ids),
    lotes: lotesParaGuardar(datos, ids),
    pagos: preparada.pagos.map((pago) => ({ ...pago, id: randomUUID() })),
  };
}

/** Une lo preparado con el número y la hora para dar la venta de control lista para guardarse. */
export function armarVentaParaGuardar(datos: DatosParaArmar): VentaParaGuardar {
  return {
    ...armarVentaSinNumero(datos),
    ...numeroDeLaVenta(datos),
    clase: 'control',
    estadoFiscal: 'no_aplica',
    certificacionId: null,
    cargoId: null,
  };
}
