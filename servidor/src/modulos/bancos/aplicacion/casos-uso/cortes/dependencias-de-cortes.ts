import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CorteDeTarjeta, DatosDeCorte } from '../../../dominio/corte-de-tarjeta.js';
import { TIPO_TARJETA } from '../../../dominio/datos-de-tarjeta.js';
import { CuentaNoEsTarjeta } from '../../../dominio/errores-de-cortes.js';
import type { SolicitudDeCorte } from '../../dto/corte-de-tarjeta.dto.js';
import type { CortesDeTarjeta } from '../../puertos/cortes-de-tarjeta.js';
import type { ConsultasMovimientos } from '../../puertos/consultas-movimientos.js';

/** Lo que usan los casos de uso de los cortes de tarjeta. */
export interface DependenciasDeCortes {
  unidadDeTrabajo: UnidadDeTrabajo;
  cortes: CortesDeTarjeta;
  consultasMovimientos: ConsultasMovimientos;
  auditoria: Auditoria;
}

/** Los datos del corte con lo opcional ya en nulo. */
export function datosDeLaSolicitud(solicitud: SolicitudDeCorte): DatosDeCorte {
  return {
    fechaDeCorte: solicitud.fechaDeCorte,
    fechaLimiteDePago: solicitud.fechaLimiteDePago,
    saldoAlCorte: solicitud.saldoAlCorte,
    pagoMinimo: solicitud.pagoMinimo ?? null,
    pagoDeContado: solicitud.pagoDeContado ?? null,
    observaciones: solicitud.observaciones ?? null,
  };
}

/**
 * @throws RecursoNoEncontrado si la cuenta no existe o no es de la empresa.
 * @throws CuentaNoEsTarjeta si la cuenta no es una tarjeta de crédito.
 */
export async function exigirTarjeta(consultas: ConsultasMovimientos, cuentaBancariaId: string): Promise<void> {
  const { tipo } = await consultas.perfilDe(cuentaBancariaId);
  if (tipo !== TIPO_TARJETA) throw new CuentaNoEsTarjeta();
}

/** El corte, con su fila bloqueada hasta el fin de la transacción. @throws RecursoNoEncontrado */
export async function corteBloqueado(cortes: CortesDeTarjeta, id: string): Promise<CorteDeTarjeta> {
  const corte = await cortes.bloquear(id);
  if (!corte) throw new RecursoNoEncontrado('El corte');
  return corte;
}
