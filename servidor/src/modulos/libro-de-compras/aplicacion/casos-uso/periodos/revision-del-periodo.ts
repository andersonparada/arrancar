import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_ANULACION_DE_DTE, avisoDeBandeja } from '../../../dominio/periodos/avisos-de-periodos.js';
import { avisosDeRecibosSinFactura } from '../../../dominio/periodos/recibos-sin-factura.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { RepositorioDeDatosFiscalesDeEmpresa } from '../../puertos/repositorios-de-datos-fiscales.js';
import type { AvisoDeRevisionDto } from '../../dto/periodo.dto.js';
import type { CifrasDeVentas } from '../../puertos/cifras-de-ventas.js';
import type { ConsultasDelPeriodo } from '../../puertos/puertos-de-periodos.js';

export interface DependenciasDeLaRevision {
  consultasDelPeriodo: Pick<ConsultasDelPeriodo, 'dtePendientesQuePuedenIrEn' | 'recibosSinFacturaHasta'>;
  cifrasDeVentas: Pick<CifrasDeVentas, 'avisosDelPeriodo'>;
  datosFiscalesDeEmpresa: Pick<RepositorioDeDatosFiscalesDeEmpresa, 'vigenteEn'>;
  reloj: Reloj;
}

/** Las facturas que faltan por pedir, con la regla de crédito del régimen de ese período. */
async function recibosPorPedir(
  { consultasDelPeriodo, datosFiscalesDeEmpresa, reloj }: DependenciasDeLaRevision,
  operador: Operador,
  periodo: string,
): Promise<AvisoDeRevisionDto[]> {
  const recibos = await consultasDelPeriodo.recibosSinFacturaHasta(periodo);
  if (recibos.length === 0) return [];
  const datos = await datosFiscalesDeEmpresa.vigenteEn(operador.empresaId, periodo);
  return avisosDeRecibosSinFactura(recibos, {
    hoy: await reloj.hoy(operador),
    conCredito: datos?.daCreditoFiscal() ?? false,
  });
}

/**
 * Lo que conviene mirar antes de declarar (nunca bloquea): los DTE pendientes en la bandeja que pueden ir en el
 * período, solo si la empresa subió lotes de la bandeja que lo toquen; los recibos a los que falta su factura; que los
 * emisores pueden anular DTE hasta el vencimiento, y lo que avisen los módulos de ventas. Corre dentro de la unidad de trabajo en curso.
 */
export async function revisionDelPeriodo(
  dependencias: DependenciasDeLaRevision,
  operador: Operador,
  periodo: string,
): Promise<AvisoDeRevisionDto[]> {
  const { consultasDelPeriodo, cifrasDeVentas } = dependencias;
  const revision: AvisoDeRevisionDto[] = [];
  const pendientes = await consultasDelPeriodo.dtePendientesQuePuedenIrEn(periodo);
  if (pendientes) {
    revision.push({ codigo: 'bandeja_pendiente', mensaje: avisoDeBandeja(pendientes), cantidad: pendientes });
  }
  revision.push(...(await recibosPorPedir(dependencias, operador, periodo)));
  revision.push({ codigo: 'anulacion_de_dte', mensaje: AVISO_DE_ANULACION_DE_DTE });
  return [...revision, ...(await cifrasDeVentas.avisosDelPeriodo(operador, periodo))];
}
