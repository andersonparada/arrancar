import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoEnLetras } from '../../../core/compartido/dominio/monto-en-letras.js';
import { aplicacionesComoSeEmitieron, comoSeEntregaron } from '../../dominio/cobros/aplicaciones-del-recibo.js';
import type { Cobro, RechazoDeCobro } from '../../dominio/cobros/cobro.js';
import type { ClaseDeRecibo } from '../../dominio/cobros/clases-de-recibo.js';
import { saldoAFavorDelCobro } from '../../dominio/cobros/lineas-del-cobro.js';
import { TEXTOS_DEL_RECIBO } from '../../dominio/cobros/numero-del-recibo.js';
import type { AjusteDto } from './ajuste.dto.js';
import { anticipoDto, type AnticipoDto } from './anticipo.dto.js';
import type { AplicacionLeida, FilaDeCobro, LineaLeida, RetencionLeida } from '../puertos/puertos-de-cobros.js';

export type { AnticipoDto };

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
  /** La venta de la que nació el recibo: se anula anulando la venta. */
  ventaId: string | null;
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

/** La retención como la ve la ficha; el recibo entregado no lleva la constancia, que puede llegar después. */
export interface RetencionDeFichaDto extends RetencionDeCobroDto {
  constancia: string | null;
}

export interface AutorizacionDelTopeDto {
  /** Nombre de quien autorizó; nulo si no consta. */
  autorizadoPor: string | null;
  autoaprobada: boolean;
}

/** El cobro con lo que rebajó y los avisos que no bloquearon el registro. */
export interface CobroConDetalleDto extends CobroDto {
  aplicaciones: LineaDeCobroDto[];
  retenciones: RetencionDeFichaDto[];
  /** Las diferencias menores que se perdonaron al cobrar (también las anuladas). */
  ajustes: AjusteDto[];
  avisos: string[];
  /** Solo en la ficha de un cobro directo que pasó del tope. */
  autorizacionDelTope?: AutorizacionDelTopeDto | null;
}

/** El recibo para imprimir (de cobro o de pago), como se entregó: sin efecto fiscal, con las retenciones en línea aparte. */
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
  /** Lo que se perdonó al cobrar: baja el saldo sin ser dinero recibido. */
  diferencias: LineaDeCobroDto[];
  /** Lo que quedó a favor del cliente al entregarlo; lo de hoy está en la ficha del cobro. */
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
    ventaId: cobro.ventaId ?? null,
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
}: LineaLeida): LineaDeCobroDto => ({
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

export const retencionDeFichaDto = (retencion: RetencionLeida): RetencionDeFichaDto => ({
  ...retencionDeCobroDto(retencion),
  constancia: retencion.constancia,
});

const saldoDto = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

/** Todo lo que el cobro bajó, vigente o no; `diferencias` es lo que se perdonó al cobrar. */
export interface LineasDelRecibo {
  aplicaciones: AplicacionLeida[];
  retenciones: RetencionLeida[];
  diferencias: LineaLeida[];
}

/** El recibo tal como se entregó: lo que pase después con el cobro solo cambia su estado (§24.8-I). */
export function reciboDeCobroDto(fila: FilaDeCobro, lineas: LineasDelRecibo): ReciboDeCobroDto {
  const { cobro } = fila;
  const aplicaciones = aplicacionesComoSeEmitieron(lineas.aplicaciones);
  const retenciones = comoSeEntregaron(lineas.retenciones);
  return {
    ...encabezadoDelRecibo(fila),
    monto: deCentavos(cobro.montoCentavos),
    montoEnLetras: montoEnLetras(cobro.montoCentavos),
    aplicaciones: aplicaciones.map(lineaDeCobroDto),
    retenciones: retenciones.map(retencionDeCobroDto),
    diferencias: comoSeEntregaron(lineas.diferencias).map(lineaDeCobroDto),
    saldoAFavor: deCentavos(saldoAFavorDelCobro(cobro.montoCentavos, aplicaciones)),
    saldoAnterior: saldoDto(cobro.saldoAnteriorCentavos),
    saldoNuevo: saldoDto(cobro.saldoNuevoCentavos),
    esAnticipo: cobro.montoCentavos > 0 && aplicaciones.length === 0 && retenciones.length === 0,
    anticipo: anticipoDto(cobro),
  };
}

function encabezadoDelRecibo({ cobro, clienteNombre, registradoPor, comoSeEntrego }: FilaDeCobro) {
  const entregado = comoSeEntrego ?? { clienteNombre, recibidoPor: registradoPor };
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
    clienteNombre: entregado.clienteNombre,
    forma: cobro.forma,
    medio: cobro.medio,
    referencia: cobro.referencia,
    bancoDelCheque: cobro.bancoDelCheque,
    recibidoPor: entregado.recibidoPor,
    estado: cobro.estado,
    rechazo: cobro.rechazo && { fecha: cobro.rechazo.fecha, motivo: cobro.rechazo.motivo },
  };
}
