/** Regenerar un mes con el caso de uso de verdad sobre los dobles en memoria de los hechos. */
import { RegenerarPeriodo, type DependenciasDeRegeneracion } from '../aplicacion/casos-uso/cierre/regenerar-periodo.js';
import { operador, type armarEscenarioDeHechos } from './escenario-de-hechos.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;

export function regenerar(e: Escenario, ejercicio: number, mes: number) {
  const vigentes = async () =>
    e
      .partidasAutomaticas()
      .filter((p) => p.ejercicio === ejercicio && p.mes === mes && p.instantanea().estado === 'contabilizada');
  const dependencias = {
    ...e.dependencias,
    periodos: { bloquear: async () => ({ periodo: { exigirAbierto: () => undefined } }) },
    automaticas: { vigentes },
    consultasDePartidas: e.partidas,
    reprocesador: { ejecutar: () => e.reprocesar() },
  } as unknown as DependenciasDeRegeneracion;
  return new RegenerarPeriodo(dependencias).ejecutar(operador, { ejercicio, mes });
}
