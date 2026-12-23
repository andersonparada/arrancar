import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import '../../../../core/contratos/cultivos-cierres.contratos.js';
import type { DatosDeCicloCerrado } from '../../../../core/contratos/cultivos-cierres.contratos.js';
import { datosDelEvento, type EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import { cierreConRepartos } from '../../../dominio/hechos/reglas/cultivos-cierre-con-repartos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/**
 * El cierre de un ciclo de la versión 1 con documentos se resuelve reabriendo y cerrando. Con su mes ya cerrado eso no se
 * puede: al reprocesarlo se le pide a Inventarios a qué fue su ajuste.
 */
export class CompletadorDeCierre {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'calendario' | 'repartos'>) {}

  async completar(operador: Operador, evento: EventoParaRegla): Promise<EventoParaRegla> {
    if (evento.nombre !== 'cultivos.ciclo_cerrado' || evento.version > 1) return evento;
    const datos = datosDelEvento<DatosDeCicloCerrado>(evento);
    if (datos.documentosDeInventarioIds.length === 0) return evento;
    if ((await this.dependencias.calendario.primerDiaAbierto(datos.fecha)) === datos.fecha) return evento;
    const repartos = await this.dependencias.repartos.deDocumentos(operador, datos.documentosDeInventarioIds);
    if (repartos.length === 0) return evento;
    return { ...evento, datos: cierreConRepartos(datos, repartos) };
  }
}
