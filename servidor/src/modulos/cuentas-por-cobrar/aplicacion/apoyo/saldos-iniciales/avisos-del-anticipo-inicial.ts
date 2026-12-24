import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeAnticipo } from '../../../dominio/cobros/anticipos.js';
import type { EntornoDelCobro } from '../../puertos/puertos-de-cobros.js';
import { avisosDe } from '../cobros/anticipo-del-cobro.js';

export type EntornoDelAnticipoInicial = Pick<EntornoDelCobro, 'inscrita' | 'regimenGeneral'>;

const mesDe = (fecha: string): string => `${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;

/**
 * Los avisos de un anticipo recibido antes de la fecha de inicio, con el régimen del mes en que se recibió. A una empresa
 * inscrita, en un servicio sin recibo de anticipo se le recuerda además que quizá debió facturarlo entonces.
 */
export async function avisosDelAnticipoInicial(
  entorno: EntornoDelAnticipoInicial,
  operador: Operador,
  { anticipo, fecha }: { anticipo: DatosDeAnticipo | null; fecha: string },
): Promise<string[]> {
  if (anticipo === null) return [];
  const avisos = await avisosDe(entorno, anticipo, { operador, fecha });
  const sinDocumento = anticipo.naturaleza === 'servicio' && anticipo.dte === null;
  if (sinDocumento && (await entorno.inscrita(operador))) {
    avisos.push(
      `Este dinero se recibió en ${mesDe(fecha)}, antes de la fecha de inicio: si debió facturarse entonces, consulte a su contador.`,
    );
  }
  return avisos;
}
