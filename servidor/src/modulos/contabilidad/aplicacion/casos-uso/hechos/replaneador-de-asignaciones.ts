import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PartidaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { planDesdeElInicio } from '../../../dominio/hechos/plan-desde-el-inicio.js';
import { CanceladorDePartidas, type CausaDeLaCancelacion } from './cancelador-de-partidas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { anteriorPorContabilizar } from './lo-posterior-de-la-nota.js';
import { ResolutorDelOrigen } from './resolutor-del-origen.js';

const EVENTO_DE_COSTO_ASIGNADO = 'cultivos.costo_asignado';

const MOTIVO = 'El origen del costo asignado se corrigió: se vuelve a planear';

/** El evento de la asignación, con lo que su regla planea hoy. */
interface Replaneo {
  evento: EventoParaRegla;
  plan: PartidaPlanificada;
  causa: CausaDeLaCancelacion;
  contexto: ContextoDeReglas;
}

/**
 * Si la partida de una compra o de un movimiento se corrigió (quizá a otro ejercicio), los costos ya asignados a un ciclo
 * desde ese origen se vuelven a planear: se reversa su partida y se contabiliza otra con lo que ahora dice el origen, con
 * la misma regla del inicio de la contabilidad que un hecho nuevo (ninguna partida automática queda antes del inicio). Si
 * ya no le toca partida, solo se reversa y el hecho de la asignación queda `anterior_al_inicio`. La partida nueva es del
 * hecho de la asignación: regenerar su mes la rehace sin volver a tocar la corrección.
 *
 * Al reprocesar (CT-ORI-u), un costo que llegó después de un cambio de concepto aún por rehacer no se planea todavía: su
 * partida se reversa y el hecho vuelve a `pendiente`, para rehacerse después de ese cambio, en orden de llegada.
 */
export class ReplaneadorDeAsignaciones {
  private readonly cancelador: CanceladorDePartidas;
  private readonly generador: GeneradorDePartida;
  private readonly resolutor: ResolutorDelOrigen;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.cancelador = new CanceladorDePartidas(dependencias);
    this.generador = new GeneradorDePartida(dependencias);
    this.resolutor = new ResolutorDelOrigen(dependencias);
  }

  /** @returns si devolvió algún costo a `pendiente`. */
  async replanear(
    operador: Operador,
    datos: {
      origen: OrigenDePartida;
      causa: CausaDeLaCancelacion;
      contexto: ContextoDeReglas;
      /** El orden de llegada de la corrección que pide el replaneo. */
      desde?: number;
    },
  ): Promise<boolean> {
    const { origen, causa, contexto, desde } = datos;
    const regla = this.dependencias.catalogo.de(EVENTO_DE_COSTO_ASIGNADO);
    const registros = await this.dependencias.pendientes.deDocumento([EVENTO_DE_COSTO_ASIGNADO], origen.documentoId);
    let devolvio = false;
    for (const { evento, estado } of registros) {
      const plan = estado === 'contabilizado' ? regla?.planear(evento, contexto) : null;
      if (plan?.tipo !== 'partida') continue;
      const replaneo = { evento, plan: plan.partida, causa, contexto };
      if (await this.esperaUnCambio(evento, { documentoId: origen.documentoId, desde }))
        devolvio = (await this.devolver(operador, replaneo)) || devolvio;
      else await this.replanearUna(operador, replaneo);
    }
    return devolvio;
  }

  private async esperaUnCambio(
    evento: EventoParaRegla,
    { documentoId, desde }: { documentoId: string; desde?: number },
  ): Promise<boolean> {
    if (desde === undefined) return false;
    return !!(await anteriorPorContabilizar(this.dependencias, evento, { documentoId, desde: desde + 1 }));
  }

  /** @returns false si el costo ya no tenía partida (su asignación se anuló). */
  private async devolver(operador: Operador, { evento, plan, causa }: Replaneo): Promise<boolean> {
    if (!(await this.reversar(operador, { plan, causa, fecha: plan.fechaDelHecho }))) return false;
    await this.dependencias.hechos.volverAPendiente([evento.id]);
    return true;
  }

  /** @returns false si no había partida que deshacer. */
  private async reversar(
    operador: Operador,
    { plan, causa, fecha }: { plan: PartidaPlanificada; causa: CausaDeLaCancelacion; fecha: string },
  ): Promise<boolean> {
    const cancelacion = {
      fechaDelHecho: fecha,
      origen: plan.origen,
      cancelacion: { forma: 'reversar' } as const,
      motivo: MOTIVO,
    };
    return (await this.cancelador.cancelar(operador, { plan: cancelacion, causa })).length > 0;
  }

  private async replanearUna(operador: Operador, datos: Replaneo): Promise<void> {
    const { evento, causa, contexto } = datos;
    const ajustado = planDesdeElInicio({ tipo: 'partida', partida: datos.plan }, contexto, evento);
    const nueva = ajustado?.tipo === 'partida' ? ajustado.partida : null;
    const fecha = nueva?.fechaDelHecho ?? contexto.fechaDeInicio;
    if (!(await this.reversar(operador, { plan: datos.plan, causa, fecha }))) return;
    if (!nueva) return this.dejarAnteriorAlInicio(evento, datos.plan.fechaDelHecho);
    const partida = await this.resolutor.completar(nueva, { evento, contexto });
    await this.generador.generar(operador, { eventoId: evento.id, planes: [partida] });
  }

  private dejarAnteriorAlInicio(evento: EventoParaRegla, fechaDelHecho: string): Promise<void> {
    const { id: eventoId, nombre } = evento;
    return this.dependencias.hechos.resolver({ eventoId, nombre, fechaDelHecho, estado: 'anterior_al_inicio' });
  }
}
