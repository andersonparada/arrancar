import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { Cobro } from '../../dominio/cobros/cobro.js';
import type { AjusteDto } from './ajuste.dto.js';
import { LEYENDA_DEL_RECIBO } from '../../dominio/cobros/numero-del-recibo.js';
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
}

export interface CobroDto extends DatosDeCobroDto {
  clienteNombre: string;
  registradoPor: string | null;
  aplicado: string;
  retenido: string;
  /** Lo devuelto al cliente de lo que quedó a favor. */
  devuelto: string;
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
  /** Las diferencias menores que se perdonaron al cobrar (también las anuladas). */
  ajustes: AjusteDto[];
  avisos: string[];
}

/** El recibo de cobro para imprimir: sin efecto fiscal, con las retenciones en línea aparte (nunca como descuento). */
export interface ReciboDeCobroDto {
  numeroImpreso: string | null;
  fecha: string;
  clienteId: string;
  clienteNombre: string;
  forma: string;
  medio: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
  monto: string;
  aplicaciones: LineaDeCobroDto[];
  retenciones: RetencionDeCobroDto[];
  saldoAFavor: string;
  anticipo: AnticipoDto | null;
  estado: string;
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
  };
}

export function cobroDto(fila: FilaDeCobro): CobroDto {
  return {
    ...datosDeCobroDto(fila.cobro),
    clienteNombre: fila.clienteNombre,
    registradoPor: fila.registradoPor,
    aplicado: deCentavos(fila.aplicadoCentavos),
    retenido: deCentavos(fila.retenidoCentavos),
    devuelto: deCentavos(fila.devueltoCentavos),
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

export function reciboDeCobroDto(
  fila: FilaDeCobro,
  { aplicaciones, retenciones }: { aplicaciones: AplicacionLeida[]; retenciones: RetencionLeida[] },
): ReciboDeCobroDto {
  const { cobro } = fila;
  return {
    numeroImpreso: cobro.numeroImpreso,
    fecha: cobro.fecha,
    clienteId: cobro.clienteId,
    clienteNombre: fila.clienteNombre,
    forma: cobro.forma,
    medio: cobro.medio,
    referencia: cobro.referencia,
    bancoDelCheque: cobro.bancoDelCheque,
    monto: deCentavos(cobro.montoCentavos),
    aplicaciones: aplicaciones.filter(({ vigente }) => vigente).map(lineaDeCobroDto),
    retenciones: retenciones.filter(({ vigente }) => vigente).map(retencionDeCobroDto),
    saldoAFavor: deCentavos(fila.saldoAFavorCentavos),
    anticipo: anticipoDto(cobro),
    estado: cobro.estado,
    leyenda: LEYENDA_DEL_RECIBO,
  };
}
