import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DepositoDeEfectivo } from '../../dominio/cobros/deposito-de-efectivo.js';
import type { FilaDeDeposito, ReciboDeUnDeposito, ReciboPendiente } from '../puertos/puertos-de-depositos.js';

/** El depósito como viaja en la API; el dinero va como texto con dos decimales. */
export interface DatosDeDepositoDto {
  id: string;
  cuentaBancariaId: string;
  movimientoId: string;
  fecha: string;
  totalDeRecibos: string;
  montoDepositado: string;
  diferencia: string;
  motivoDeDiferencia: string | null;
  referencia: string | null;
  montoSinRecibo: string;
  /** Este y el siguiente solo se entregan a quien ve el saldo del dinero guardado. */
  excesoSobreLoGuardado?: string;
  sobreElTopeDeHoy?: string;
  motivoDeExceso: string | null;
  reemplazaAId: string | null;
  motivoDeCorreccion: string | null;
  estado: string;
  cobroIds: string[];
}

export interface DepositoDeEfectivoDto extends DatosDeDepositoDto {
  cuentaBancariaNombre: string;
  registradoPor: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}

export interface ReciboDeDepositoDto {
  cobroId: string;
  numeroImpreso: string | null;
  fecha: string;
  clienteNombre: string;
  monto: string;
}

export interface DepositoConRecibosDto extends DepositoDeEfectivoDto {
  recibos: ReciboDeDepositoDto[];
  /** Solo al anular o corregir: lo que conviene revisar por un conteo ya ajustado. */
  avisos?: string[];
}

export interface ReciboPendienteDto extends ReciboDeDepositoDto {
  registradoPor: string | null;
  /** Días enteros sin depositar a hoy. */
  dias: number;
  tramo: string;
}

export function datosDeDepositoDto(deposito: DepositoDeEfectivo): DatosDeDepositoDto {
  return {
    id: deposito.id,
    cuentaBancariaId: deposito.cuentaBancariaId,
    movimientoId: deposito.movimientoId,
    fecha: deposito.fecha,
    totalDeRecibos: deCentavos(deposito.totalDeRecibosCentavos),
    montoDepositado: deCentavos(deposito.montoDepositadoCentavos),
    diferencia: deCentavos(deposito.diferenciaCentavos),
    motivoDeDiferencia: deposito.motivoDeDiferencia,
    referencia: deposito.referencia,
    montoSinRecibo: deCentavos(deposito.montoSinReciboCentavos),
    excesoSobreLoGuardado: deCentavos(deposito.excesoCentavos),
    sobreElTopeDeHoy: deCentavos(deposito.sobreElTopeCentavos),
    motivoDeExceso: deposito.motivoDeExceso,
    reemplazaAId: deposito.reemplazaAId ?? null,
    motivoDeCorreccion: deposito.motivoDeCorreccion ?? null,
    estado: deposito.estado,
    cobroIds: deposito.cobroIds,
  };
}

/**
 * El depósito como se guarda en la auditoría: además, el resto que había sin recibo. Es un saldo, por eso no sale en la
 * API, que solo pide ver recibos.
 */
export function depositoAuditado(deposito: DepositoDeEfectivo) {
  const habia = deposito.habiaSinReciboCentavos;
  return { ...datosDeDepositoDto(deposito), habiaSinRecibo: habia === null ? null : deCentavos(habia) };
}

export function depositoDto(fila: FilaDeDeposito): DepositoDeEfectivoDto {
  return {
    ...datosDeDepositoDto(fila.deposito),
    cuentaBancariaNombre: fila.cuentaBancariaNombre,
    registradoPor: fila.registradoPor,
    fechaDeAnulacion: fila.anulacion?.fecha ?? null,
    motivoDeAnulacion: fila.anulacion?.motivo ?? null,
  };
}

export const reciboDeDepositoDto = ({
  cobroId,
  numeroImpreso,
  fecha,
  clienteNombre,
  montoCentavos,
}: ReciboDeUnDeposito): ReciboDeDepositoDto => ({
  cobroId,
  numeroImpreso,
  fecha,
  clienteNombre,
  monto: deCentavos(montoCentavos),
});

export function reciboPendienteDto(recibo: ReciboPendiente, { dias, tramo }: { dias: number; tramo: string }) {
  return { ...reciboDeDepositoDto(recibo), registradoPor: recibo.registradoPor, dias, tramo };
}
