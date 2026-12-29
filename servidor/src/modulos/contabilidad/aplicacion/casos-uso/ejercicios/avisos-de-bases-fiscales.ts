import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { hallazgoDeBasesDistintas } from '../../../dominio/cierre/bases-distintas.js';
import type { FotoFiscalDelEjercicio } from '../../../dominio/cierre/foto-fiscal-del-ejercicio.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import { marcoVigente } from '../../../dominio/marcos/marco-vigente.js';
import type { DependenciasDeEjercicios } from './dependencias-de-ejercicios.js';

type Usadas = Pick<DependenciasDeEjercicios, 'marcos' | 'configuracionDeMarco' | 'bases'>;

/**
 * El aviso de bases contables y fiscales distintas (§4.3, CA-12): solo si algún mes del año estuvo en el régimen sobre
 * utilidades y el año se lleva con las NIIF para las PYMES. Si no, ni se pregunta.
 */
export async function avisosDeBasesFiscales(
  { marcos, configuracionDeMarco, bases }: Usadas,
  operador: Operador,
  anio: { ejercicio: number; foto: Pick<FotoFiscalDelEjercicio, 'huboUtilidades'> },
): Promise<HallazgoDeCierre[]> {
  if (!anio.foto.huboUtilidades) return [];
  const porOmision = await configuracionDeMarco.marcoPorOmision(operador);
  const { marco } = marcoVigente({ filas: await marcos.listar(), ejercicio: anio.ejercicio, porOmision });
  if (marco !== 'niif_pymes') return [];
  return hallazgoDeBasesDistintas(await bases.aLaFecha(operador, `${anio.ejercicio}-12-31`));
}
