import { avisoDeResultados, type ResultadosDeLaApertura } from '../../../dominio/cierre/resultados-de-la-apertura.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';

interface MesRevisado {
  clave: ClaveDePeriodo;
  inicio: InicioContable;
  resultados: ResultadosDeLaApertura;
}

/** Sale en cada mes del año en que empezó la contabilidad: a los siguientes la apertura ya no les cuenta. */
export function hallazgoDeResultadosDeApertura({ clave, inicio, resultados }: MesRevisado): HallazgoDeCierre[] {
  if (Number(inicio.fecha.slice(0, 4)) !== clave.ejercicio) return [];
  const aviso = avisoDeResultados(inicio.fecha, resultados);
  return aviso ? [{ ...aviso, nivel: 'aviso' }] : [];
}
