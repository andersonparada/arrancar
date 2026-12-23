import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoEnLetras } from '../../../core/compartido/dominio/monto-en-letras.js';
import { aplicacionesComoSeEmitieron } from '../../dominio/cobros/aplicaciones-del-recibo.js';
import type { Cobro, RechazoDeCobro } from '../../dominio/cobros/cobro.js';
import type { ClaseDeRecibo } from '../../dominio/cobros/clases-de-recibo.js';
import { TEXTOS_DEL_RECIBO } from '../../dominio/cobros/numero-del-recibo.js';
import type { AplicacionLeida, FilaDeCobro, RetencionLeida } from '../puertos/puertos-de-cobros.js';

export interface AnticipoDto {
  naturaleza: string;
  referenciaDeContrato: string | null;
  fechaPactadaDePrestacion: string | null;
  autorizacionFel: string | null;
  serie: string | null;
  numero: string | null;
}

/** El cobro como viaja en la API y en la auditoría; el dinero va como texto con dos decimales. */
export interface DatosDeCobroDto {
  id: string;
  clienteId: string;
  numero: number;
  numeroImpreso: string | null;
  forma: string;
  medio: string | null;
  fecha: string;
  monto: string;
  movimientoId: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
  estado: string;
  anticipo: AnticipoDto | null;
  /** El depósito de efectivo que lo ligó; nulo si está pendiente (solo el efectivo directo). */
  depositoDeEfectivoId: string | null;
  claseDeRecibo: ClaseDeRecibo;
  grupoDePagoId: string | null;
  /** Solo un cobro rechazado: cuándo, por qué y el débito de Bancos, si lo hubo. */
  rechazo: RechazoDeCobro | null;
}

export interface CobroDto extends DatosDeCobroDto {
  clienteNombre: string;
  registradoPor: string | null;
  aplicado: string;
  retenido: string;
  saldoAFavor: string;
}

export interface LineaDeCobroDto {
  id: string;
  cargoId: string;
  documento: string;
  /** El tipo de documento (DTE) que abona; con la serie, el número y la autorización completa «Ampara el pago de…». */
  tipo: string;
  autorizacionFel: string | null;
  monto: string;
  vigente: boolean;
}

export interface RetencionDeCobroDto extends LineaDeCobroDto {
  retencionRecibidaId: string;
}

/** El cobro con lo que rebajó y los avisos que no bloquearon el registro. */
export interface CobroConDetalleDto extends CobroDto {
  aplicaciones: LineaDeCobroDto[];
  retenciones: RetencionDeCobroDto[];
  avisos: string[];
}

/** El recibo para imprimir (de cobro o de pago): sin efecto fiscal, con las retenciones en línea aparte. */
export interface ReciboDeCobroDto {
  cobroId: string;
  claseDeRecibo: ClaseDeRecibo;
  titulo: string;
  grupoDePagoId: string | null;
  numeroImpreso: string | null;
  fecha: string;
  clienteId: string;
  clienteNombre: string;
  forma: string;
  medio: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
  monto: string;
  montoEnLetras: string;
  aplicaciones: LineaDeCobroDto[];
  retenciones: RetencionDeCobroDto[];
  saldoAFavor: string;
  /** La deuda de esa clase antes y después de este recibo; nulos en recibos anteriores a que se guardaran. */
  saldoAnterior: string | null;
  saldoNuevo: string | null;
  /** Dinero que no abonó ningún comprobante: el recibo dice «Anticipo». */
  esAnticipo: boolean;
  anticipo: AnticipoDto | null;
  recibidoPor: string | null;
  estado: string;
  /** Solo un recibo de cheque rechazado: la fecha y el motivo que se imprimen. */
  rechazo: { fecha: string; motivo: string } | null;
  leyenda: string;
}

function anticipoDto(cobro: Cobro): AnticipoDto | null {
  const { anticipo } = cobro;
  if (anticipo === null) return null;
  return {
    naturaleza: anticipo.naturaleza,
    referenciaDeContrato: anticipo.referenciaDeContrato,
    fechaPactadaDePrestacion: anticipo.fechaPactadaDePrestacion,
    autorizacionFel: anticipo.dte?.autorizacionFel ?? null,
    serie: anticipo.dte?.serie ?? null,
    numero: anticipo.dte?.numero ?? null,
  };
}

export function datosDeCobroDto(cobro: Cobro): DatosDeCobroDto {
  return {
    id: cobro.id,
    clienteId: cobro.clienteId,
    numero: cobro.numero,
    numeroImpreso: cobro.numeroImpreso,
    forma: cobro.forma,
    medio: cobro.medio,
    fecha: cobro.fecha,
    monto: deCentavos(cobro.montoCentavos),
    movimientoId: cobro.movimientoId,
    referencia: cobro.referencia,
    bancoDelCheque: cobro.bancoDelCheque,
    estado: cobro.estado,
    anticipo: anticipoDto(cobro),
    depositoDeEfectivoId: cobro.depositoDeEfectivoId,
    claseDeRecibo: cobro.claseDeRecibo,
    grupoDePagoId: cobro.grupoDePagoId,
    rechazo: cobro.rechazo,
  };
}

export function cobroDto(fila: FilaDeCobro): CobroDto {
  return {
    ...datosDeCobroDto(fila.cobro),
    clienteNombre: fila.clienteNombre,
    registradoPor: fila.registradoPor,
    aplicado: deCentavos(fila.aplicadoCentavos),
    retenido: deCentavos(fila.retenidoCentavos),
    saldoAFavor: deCentavos(fila.saldoAFavorCentavos),
  };
}

export const lineaDeCobroDto = ({
  id,
  cargoId,
  documento,
  tipo,
  autorizacionFel,
  montoCentavos,
  vigente,
}: AplicacionLeida): LineaDeCobroDto => ({
  id,
  cargoId,
  documento,
  tipo,
  autorizacionFel,
  monto: deCentavos(montoCentavos),
  vigente,
});

export const retencionDeCobroDto = (retencion: RetencionLeida): RetencionDeCobroDto => ({
  ...lineaDeCobroDto(retencion),
  retencionRecibidaId: retencion.retencionRecibidaId,
});

const saldoDto = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

export function reciboDeCobroDto(
  fila: FilaDeCobro,
  { aplicaciones, retenciones }: { aplicaciones: AplicacionLeida[]; retenciones: RetencionLeida[] },
): ReciboDeCobroDto {
  const { cobro } = fila;
  const emitidas = aplicaciones.map((linea) => (linea.bajaPorRechazo ? { ...linea, vigente: true } : linea));
  const delRecibo = aplicacionesComoSeEmitieron(emitidas).map(lineaDeCobroDto);
  const retenidas = retenciones.filter(({ vigente }) => vigente).map(retencionDeCobroDto);
  return {
    ...encabezadoDelRecibo(fila),
    monto: deCentavos(cobro.montoCentavos),
    montoEnLetras: montoEnLetras(cobro.montoCentavos),
    aplicaciones: delRecibo,
    retenciones: retenidas,
    saldoAFavor: deCentavos(saldoAFavorEmitido(fila, delRecibo)),
    saldoAnterior: saldoDto(cobro.saldoAnteriorCentavos),
    saldoNuevo: saldoDto(cobro.saldoNuevoCentavos),
    esAnticipo: cobro.montoCentavos > 0 && delRecibo.length === 0 && retenidas.length === 0,
    anticipo: anticipoDto(cobro),
  };
}

/** Un recibo de cheque rechazado se reimprime con lo que sobró al emitirlo, no con lo que queda hoy (nada). */
function saldoAFavorEmitido({ cobro, saldoAFavorCentavos }: FilaDeCobro, lineas: LineaDeCobroDto[]): number {
  if (cobro.estado !== 'rechazado') return saldoAFavorCentavos;
  return lineas.reduce((resto, { monto }) => resto - aCentavos(monto), cobro.montoCentavos);
}

function encabezadoDelRecibo({ cobro, clienteNombre, registradoPor }: FilaDeCobro) {
  const { titulo, leyenda } = TEXTOS_DEL_RECIBO[cobro.claseDeRecibo];
  return {
    cobroId: cobro.id,
    claseDeRecibo: cobro.claseDeRecibo,
    titulo,
    leyenda,
    grupoDePagoId: cobro.grupoDePagoId,
    numeroImpreso: cobro.numeroImpreso,
    fecha: cobro.fecha,
    clienteId: cobro.clienteId,
    clienteNombre,
    forma: cobro.forma,
    medio: cobro.medio,
    referencia: cobro.referencia,
    bancoDelCheque: cobro.bancoDelCheque,
    recibidoPor: registradoPor,
    estado: cobro.estado,
    rechazo: cobro.rechazo && { fecha: cobro.rechazo.fecha, motivo: cobro.rechazo.motivo },
  };
}
