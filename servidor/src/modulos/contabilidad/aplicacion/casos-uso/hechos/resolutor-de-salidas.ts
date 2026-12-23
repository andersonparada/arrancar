import { ConceptoDeGastoPendiente } from '../../../dominio/hechos/errores-de-hechos.js';
import { HistoriaDeLaLinea } from '../../../dominio/hechos/historia-de-la-linea.js';
import type { LineaPlanificada, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciaDelOrigen } from '../../../dominio/hechos/dependencia-del-origen.js';
import { lineasRepartidas } from '../../../dominio/hechos/reglas/activos-fijos-clasificacion.js';
import type { HistoriaPedida, SalidaDePuente } from '../../../dominio/hechos/salidas-de-la-puente.js';
import type { Partida } from '../../../dominio/partida.js';
import { BuscadorDelOrigen } from './buscador-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { LectorDeHistoria } from './lector-de-historia.js';
import { antesDeArmar, laMayor, type Hecho, type Resuelta } from './salida-resuelta.js';

const EVENTO_DE_CONCEPTO = 'activos-fijos.concepto_de_gasto_completado';

const esDeGasto = ({ rol, alternativa }: LineaPlanificada) => (alternativa ?? { rol }).rol === 'gasto_por_concepto';

const sinConcepto = (linea: LineaPlanificada) =>
  esDeGasto(linea) && !(linea.alternativa ?? linea).llave && linea.debe + linea.haber > 0;

function conConcepto(linea: LineaPlanificada, llave: string): LineaPlanificada {
  if (!esDeGasto(linea)) return linea;
  return linea.alternativa ? { ...linea, alternativa: { ...linea.alternativa, llave } } : { ...linea, llave };
}

/** El lado de la partida reemplazado, con el Debe primero. */
function conElLado(plan: PartidaPlanificada, lado: 'debe' | 'haber', lineas: LineaPlanificada[]) {
  const otras = plan.lineas.filter((linea) => (lado === 'debe' ? linea.haber : linea.debe) > 0);
  return { ...plan, lineas: lado === 'debe' ? [...lineas, ...otras] : [...otras, ...lineas] };
}

/**
 * Completa una salida de la puente de compras de activos (CT-ORI-g, «Orden para decidir»): dónde quedó la compra, si
 * lleva partida, con qué fecha y con qué cuentas; y a qué gasto va.
 */
export class ResolutorDeSalidas {
  private readonly buscador: BuscadorDelOrigen;
  private readonly historia: LectorDeHistoria;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.buscador = new BuscadorDelOrigen(dependencias);
    this.historia = new LectorDeHistoria(dependencias);
  }

  /** @throws OrigenPorContabilizar si la compra no se ha contabilizado; ConceptoDeGastoPendiente si falta el gasto. */
  async completar(plan: PartidaPlanificada, hecho: Hecho): Promise<Resuelta> {
    const segun = plan.segunElOrigen;
    const resuelta = segun?.decideLaFecha ? await this.segunLaCompra(plan, segun, hecho) : { partida: plan };
    return 'omitida' in resuelta ? resuelta : this.conSuGasto(resuelta.partida, plan.salidaDePuente!);
  }

  private async segunLaCompra(plan: PartidaPlanificada, segun: DependenciaDelOrigen, hecho: Hecho): Promise<Resuelta> {
    const partidas = await this.buscador.partidas(segun, hecho);
    const momento = segun.decideLaFecha!.momento;
    const ocurrio = momento ? new Date(momento) : hecho.evento.ocurridoEn;
    if (!partidas && antesDeArmar(ocurrio, hecho.contexto)) return { omitida: 'anterior_al_inicio' };
    const fechaDelHecho = laMayor(plan.fechaDelHecho, hecho.contexto.fechaDeInicio);
    const fechada = { ...plan, fechaDelHecho, segunElOrigen: undefined };
    const lado = segun.lado!;
    if (!partidas) return { partida: conElLado(fechada, lado, segun.recogidoPorLaApertura) };
    const repartidas = segun.historia && (await this.deOtroEjercicio(fechada, segun.historia, { partidas, hecho }));
    return { partida: repartidas ? conElLado(fechada, lado, repartidas) : fechada };
  }

  /** Las líneas según la historia de la línea, o `null` si la compra es del ejercicio en que queda la salida. */
  private async deOtroEjercicio(
    plan: PartidaPlanificada,
    pedida: HistoriaPedida,
    { partidas, hecho }: { partidas: readonly Partida[]; hecho: Hecho },
  ): Promise<LineaPlanificada[] | null> {
    const dia = await this.dependencias.calendario.primerDiaAbierto(plan.fechaDelHecho);
    const ejercicio = Number(dia.slice(0, 4));
    const deLaFactura = pedida.emisionDeLaFactura ? Number(pedida.emisionDeLaFactura.slice(0, 4)) : Infinity;
    const compra = {
      ejercicio: Math.min(deLaFactura, ...partidas.map((partida) => partida.ejercicio)),
      esNota: pedida.esNota,
    };
    if (compra.ejercicio >= ejercicio) return null;
    const consulta = { lineaId: pedida.lineaId, hasta: hecho.evento, compraRecogida: false };
    const historia = HistoriaDeLaLinea.de(compra, await this.historia.movimientos(consulta));
    const reparto = historia.repartir({ ejercicio, montoCentavos: pedida.montoCentavos });
    const concepto = plan.lineas.find(esDeGasto)?.llave ?? null;
    return lineasRepartidas(pedida, reparto, concepto);
  }

  /** Un costo cuya vuelta ya cerró no se asienta; al que le falta el gasto se le busca el completado. */
  private async conSuGasto(plan: PartidaPlanificada, { clave, vuelta }: SalidaDePuente): Promise<Resuelta> {
    const { pendientes } = this.dependencias;
    const vueltas = await pendientes.conDato([vuelta.evento], vuelta);
    if (vueltas.some(({ estado }) => estado === 'sin_partida')) return { omitida: 'sin_partida' };
    if (!plan.lineas.some(sinConcepto)) return { partida: plan };
    const completados = await pendientes.conDato([EVENTO_DE_CONCEPTO], { llave: 'salidaId', valor: clave });
    const datos = completados.at(-1)?.evento.datos as { conceptoDeGastoId: string } | undefined;
    if (datos) return { partida: { ...plan, lineas: plan.lineas.map((l) => conConcepto(l, datos.conceptoDeGastoId)) } };
    if (vueltas.length > 0) return { omitida: 'sin_partida' };
    throw new ConceptoDeGastoPendiente();
  }
}
