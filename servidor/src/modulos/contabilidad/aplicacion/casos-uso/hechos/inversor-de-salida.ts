import { AltaPorContabilizar, OrigenPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import { HistoriaDeLaLinea } from '../../../dominio/hechos/historia-de-la-linea.js';
import { registraLaSalida } from '../../../dominio/hechos/movimientos-de-la-linea.js';
import type { EventoParaRegla, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { VueltaDePuente } from '../../../dominio/hechos/salidas-de-la-puente.js';
import type { Partida } from '../../../dominio/partida.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import { BuscadorDelOrigen } from './buscador-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { LectorDeHistoria } from './lector-de-historia.js';
import { lineasAlReves, type LoQueSeConserva } from './lineas-al-reves.js';
import { despuesDeArmar } from '../../../dominio/hechos/momento-de-la-apertura.js';
import { laMayor, type Hecho, type Resuelta } from './salida-resuelta.js';
import { costoManualAnterior, type Vuelta } from './vuelta-de-costo-manual.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from '../../../dominio/hechos/reglas/libro-de-compras-registrado.js';

/** Cuándo se hizo de verdad la salida: la de un descarte completado después lo dice en sus datos. */
const momentoDe = ({ evento }: EventoConEstado): Pick<EventoParaRegla, 'ocurridoEn' | 'aperturaVista'> => {
  const { descartadaEn } = evento.datos as { descartadaEn?: string | null };
  return descartadaEn ? { ocurridoEn: new Date(descartadaEn) } : evento;
};

const sinPartida = { omitida: 'sin_partida' } as const;

/**
 * Deshace una salida de la puente (CT-ORI-g, «La vuelta»): busca la partida que tuvo ese costo y la pone al revés; si no
 * la tuvo, decide por qué.
 */
export class InversorDeSalida {
  private readonly buscador: BuscadorDelOrigen;
  private readonly historia: LectorDeHistoria;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.buscador = new BuscadorDelOrigen(dependencias);
    this.historia = new LectorDeHistoria(dependencias);
  }

  /** @throws AltaPorContabilizar si la salida o la compra todavía no se contabilizan. */
  async completar(plan: PartidaPlanificada, hecho: Hecho): Promise<Resuelta> {
    const inversa = plan.inversaDe!;
    const fechaDelHecho = inversa.decideLaFecha
      ? laMayor(plan.fechaDelHecho, hecho.contexto.fechaDeInicio)
      : plan.fechaDelHecho;
    const vuelta = { plan: { ...plan, fechaDelHecho, inversaDe: undefined }, inversa, hecho };
    const { salida, evento } = inversa.salida
      ? await this.buscarSalida(inversa)
      : { salida: undefined, evento: undefined };
    if (salida) return this.alReves(vuelta, { partida: salida, evento: evento! });
    return this.sinHaberla(vuelta, evento);
  }

  private async buscarSalida({ salida, clave, origen }: VueltaDePuente) {
    const { pendientes, origenes } = this.dependencias;
    const eventos = (await pendientes.conDato([salida.evento], salida)).filter(({ evento }) =>
      registraLaSalida(evento, clave),
    );
    const vigentes = await origenes.vigentesDe(origen);
    for (const evento of eventos) {
      const partida = vigentes.find((una) => una.instantanea().hechoEventoId === evento.evento.id);
      if (partida) return { salida: partida, evento };
    }
    return { salida: undefined, evento: eventos.at(-1) };
  }

  /** Las partidas de la compra; `null` si la recogió la apertura. */
  private async partidasDeLaCompra({ inversa, hecho }: Vuelta): Promise<Partida[] | null> {
    const origen = { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: inversa.compra!.documentoId };
    const halladas = await this.buscador.partidas({ origen, ejercicioAnterior: [], recogidoPorLaApertura: [] }, hecho);
    return halladas?.principales ?? null;
  }

  private async alReves(
    vuelta: Vuelta,
    { partida, evento }: { partida: Partida; evento: EventoConEstado },
  ): Promise<Resuelta> {
    const { plan, inversa } = vuelta;
    const dia = await this.dependencias.calendario.primerDiaAbierto(plan.fechaDelHecho);
    const deOtro = partida.ejercicio !== Number(dia.slice(0, 4));
    const conserva = deOtro ? await this.queSeConserva(vuelta, evento) : null;
    const lado = inversa.compra ? inversa.lado : 'ambos';
    const lineas = await lineasAlReves(this.dependencias, { partida, lado, conserva });
    return { partida: { ...plan, lineas } };
  }

  /** De otro ejercicio: la transitoria entera se conserva; si no, lo que ya estaba en ajustes. */
  private async queSeConserva(vuelta: Vuelta, { evento }: EventoConEstado): Promise<LoQueSeConserva | null> {
    const { inversa, hecho } = vuelta;
    const { causa } = evento.datos as { causa?: string | null };
    if (causa === 'saldos_iniciales') return null;
    const { compra, clave } = inversa;
    if (!compra) return { ajustes: 0 };
    const partidas = await this.partidasDeLaCompra(vuelta);
    if (!partidas) return null;
    const movimientos = await this.historia.movimientos({
      lineaId: compra.lineaId,
      hasta: hecho.evento,
      compraRecogida: false,
    });
    const ejercicio = Math.min(...partidas.map((partida) => partida.ejercicio));
    const historia = HistoriaDeLaLinea.de({ ejercicio, esNota: compra.esNota }, movimientos);
    return { ajustes: Math.abs(historia.salida(clave)?.ajustes ?? 0) };
  }

  /** Filas 3 a 7 de «La vuelta»: la salida no tiene partida. */
  private async sinHaberla(vuelta: Vuelta, salida: EventoConEstado | undefined): Promise<Resuelta> {
    if (!salida) return sinPartida;
    const { inversa, hecho } = vuelta;
    const recogida = inversa.compra !== null && inversa.decideLaFecha && (await this.recogida(vuelta));
    if (recogida && !despuesDeArmar(momentoDe(salida), hecho.contexto)) {
      return despuesDeArmar(hecho.evento, hecho.contexto) ? this.contraLaTransitoria(vuelta) : sinPartida;
    }
    return this.segunSuHecho(vuelta, salida);
  }

  private async recogida(vuelta: Vuelta): Promise<boolean> {
    try {
      return (await this.partidasDeLaCompra(vuelta)) === null;
    } catch (error) {
      if (error instanceof OrigenPorContabilizar) throw new AltaPorContabilizar(vuelta.hecho.evento.nombre);
      throw error;
    }
  }

  private async segunSuHecho(vuelta: Vuelta, salida: EventoConEstado): Promise<Resuelta> {
    const { inversa, hecho } = vuelta;
    const { estado, errorCodigo } = salida;
    if (errorCodigo === 'concepto_de_gasto_pendiente') return { ...sinPartida, reprocesar: inversa.salida };
    if (estado === null || estado === 'pendiente' || estado === 'con_error')
      throw new AltaPorContabilizar(hecho.evento.nombre);
    // Un costo manual o una nota sin marca de antes del inicio los trae la apertura: su vuelta va contra la transitoria.
    if (inversa.decideLaFecha || estado !== 'anterior_al_inicio') return sinPartida;
    if (inversa.compra) return this.contraLaTransitoria(vuelta);
    return this.contraLaTransitoria(await costoManualAnterior(this.dependencias, { vuelta, salida }));
  }

  private contraLaTransitoria({ plan, inversa }: Pick<Vuelta, 'plan' | 'inversa'>): Resuelta {
    return inversa.sinPartida ? { partida: { ...plan, lineas: inversa.sinPartida } } : sinPartida;
  }
}
