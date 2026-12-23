import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import type { ContextoDeReglas, EventoParaRegla, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { ResolutorDelOrigen } from './resolutor-del-origen.js';

/** Arma las partidas de un hecho (completando lo que depende de su origen) y dice en qué estado queda. */
export class PartidasDelHecho {
  private readonly generador: GeneradorDePartida;
  private readonly resolutor: ResolutorDelOrigen;

  constructor(
    dependencias: DependenciasDeHechos,
    private readonly altaPendiente: BuscadorDeAltaPendiente,
  ) {
    this.generador = new GeneradorDePartida(dependencias);
    this.resolutor = new ResolutorDelOrigen(dependencias);
  }

  /** Contabilizado si quedó al menos una; todas van en el mismo punto de guardado. */
  async generarTodas(
    operador: Operador,
    datos: { evento: EventoParaRegla; partidas: PartidaPlanificada[]; contexto: ContextoDeReglas },
  ): Promise<EstadoDeHecho> {
    const { evento, partidas, contexto } = datos;
    let estado: EstadoDeHecho = 'sin_partida';
    for (const plan of partidas) {
      if ((await this.generar(operador, { evento, plan, contexto })) === 'contabilizado') estado = 'contabilizado';
    }
    return estado;
  }

  /** @throws AltaPorContabilizar si la partida solo se arma sobre una vigente y el alta aún no se contabiliza. */
  async generar(
    operador: Operador,
    datos: { evento: EventoParaRegla; plan: PartidaPlanificada; contexto: ContextoDeReglas },
  ): Promise<EstadoDeHecho> {
    const { evento, contexto } = datos;
    const plan = await this.resolutor.completar(datos.plan, { evento, contexto });
    if (await this.generador.generar(operador, { eventoId: evento.id, plan })) return 'contabilizado';
    if (plan.soloConPartidaVigente && (await this.altaPendiente.existe(plan.origen, contexto)))
      throw new AltaPorContabilizar(evento.nombre);
    return 'sin_partida';
  }
}
