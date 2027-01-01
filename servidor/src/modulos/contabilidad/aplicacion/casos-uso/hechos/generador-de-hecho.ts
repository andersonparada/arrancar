import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../../core/compartido/dominio/fecha-local.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AltaPorContabilizar,
  ReclasificacionAnteriorPorContabilizar,
} from '../../../dominio/hechos/errores-de-hechos.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type { EventoParaRegla, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { HallazgoDeSalida } from '../../../dominio/hechos/salidas-de-la-puente.js';
import { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import { CorrectorDelRecalculo } from './corrector-del-recalculo.js';
import { costoManualDeOtroAnio } from './costo-manual-de-otro-anio.js';
import { CuentasDelOrigen } from './cuentas-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { InversorDeSalida } from './inversor-de-salida.js';
import { anteriorPorContabilizar } from './lo-posterior-de-la-nota.js';
import { ReclasificadorDeMovimiento } from './reclasificador-de-movimiento.js';
import { ReclasificadorDelGasto } from './reclasificador-del-gasto.js';
import { ResolutorDeSalidas } from './resolutor-de-salidas.js';
import { ResolutorDelOrigen } from './resolutor-del-origen.js';
import type { Hecho, Omitida, Resuelta } from './salida-resuelta.js';

export interface Generado {
  estado: EstadoDeHecho;
  /** Con `con_error`: por qué, cuando se deshizo lo que había y aun así queda algo por hacer. */
  errorCodigo?: string;
  /** Una corrección de lo recogido por la apertura asentó en este acto la nota como quedó. */
  asentoLaNotaNueva?: boolean;
  /** Si quedó sin partida y hay algo que revisar, por qué. */
  motivo?: string;
  /** El texto de un aviso, que se guarda aunque haya partida. */
  detalle?: string;
  /** La fecha con que se ve un hecho sin partida que deja aviso. */
  fechaDelHecho?: string;
  /** Salidas que esperaban y que hay que volver a contabilizar. */
  reprocesar: HallazgoDeSalida[];
}

interface Pedido extends Hecho {
  partidas: PartidaPlanificada[];
  reproceso: boolean;
}

interface Completadas {
  planes: PartidaPlanificada[];
  omitidas: Omitida[];
  /** Las que ya tenían su partida de este mismo evento. */
  yaAsentadas: number;
  /** El texto del aviso, con partida o sin ella. */
  detalle?: string;
}

/** El estado del hecho: contabilizado con una sola partida; si todas las trae la apertura, anterior al inicio. */
function estadoDe({ omitidas, yaAsentadas }: Completadas, hechas: boolean[]): EstadoDeHecho {
  if (yaAsentadas > 0 || hechas.includes(true)) return 'contabilizado';
  const todasDeLaApertura =
    hechas.length === 0 && omitidas.length > 0 && omitidas.every((o) => o.omitida === 'anterior_al_inicio');
  return todasDeLaApertura ? 'anterior_al_inicio' : 'sin_partida';
}

/** Qué aguarda y de cuándo es el cambio que lo frena. */
const esperaDe = (evento: EventoParaRegla, anterior: EventoParaRegla) => ({
  esCosto: evento.nombre.startsWith('cultivos.'),
  fecha: fechaLocalEn(anterior.ocurridoEn, ZONA_HORARIA_POR_OMISION),
});

/** Completa las partidas de un evento y las asienta todas en el mismo punto de guardado. */
export class GeneradorDeHecho {
  private readonly generador: GeneradorDePartida;
  private readonly resolutor: ResolutorDelOrigen;
  private readonly cuentasDelOrigen: CuentasDelOrigen;
  private readonly salidas: ResolutorDeSalidas;
  private readonly inversor: InversorDeSalida;
  private readonly altaPendiente: BuscadorDeAltaPendiente;
  private readonly reclasificador: ReclasificadorDelGasto;
  private readonly movimientos: ReclasificadorDeMovimiento;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.generador = new GeneradorDePartida(dependencias);
    this.resolutor = new ResolutorDelOrigen(dependencias);
    this.cuentasDelOrigen = new CuentasDelOrigen(dependencias);
    this.salidas = new ResolutorDeSalidas(dependencias);
    this.inversor = new InversorDeSalida(dependencias);
    this.altaPendiente = new BuscadorDeAltaPendiente(dependencias);
    this.reclasificador = new ReclasificadorDelGasto(dependencias);
    this.movimientos = new ReclasificadorDeMovimiento(dependencias);
  }

  /**
   * @throws AltaPorContabilizar si una partida solo se arma sobre una vigente y el alta aún no se contabiliza;
   * ReclasificacionAnteriorPorContabilizar si un cambio de concepto o una corrección anterior del movimiento sigue así.
   */
  async generar(operador: Operador, pedido: Pedido): Promise<Generado> {
    const completadas = await this.completarTodas(pedido);
    const { planes, omitidas } = completadas;
    const hechas = await this.generador.generar(operador, { eventoId: pedido.evento.id, planes });
    for (const [indice, plan] of planes.entries()) await this.despuesDeGenerar(plan, pedido, hechas[indice]!);
    const reprocesar = omitidas.flatMap((omitida) => omitida.reprocesar ?? []);
    const motivo = planes.map((plan) => plan.motivoSinPartida).find(Boolean);
    const conAviso = await this.avisarLasOmitidas(omitidas, pedido);
    const { detalle } = completadas;
    const estado = estadoDe(completadas, hechas);
    return { estado, motivo, reprocesar, detalle, fechaDelHecho: conAviso?.fechaDelHecho };
  }

  private async avisarLasOmitidas(omitidas: Completadas['omitidas'], { evento }: Hecho) {
    const conAviso = omitidas.find(({ aviso }) => aviso);
    if (conAviso) await this.dependencias.hechos.ponerAviso(evento.id, conAviso.aviso!);
    return conAviso;
  }

  private async completarTodas(pedido: Pedido): Promise<Completadas> {
    const completadas: Completadas = { planes: [], omitidas: [], yaAsentadas: 0 };
    const corrector = await CorrectorDelRecalculo.para(this.dependencias, pedido.partidas);
    for (const plan of pedido.partidas) {
      if (pedido.reproceso && (await this.yaAsentada(plan, pedido))) {
        completadas.yaAsentadas += 1;
        continue;
      }
      const resuelta = await this.completar(plan, { hecho: pedido, corrector });
      completadas.detalle ??= resuelta.detalle;
      if ('partida' in resuelta) completadas.planes.push(resuelta.partida);
      else completadas.omitidas.push(resuelta);
    }
    return completadas;
  }

  private async completar(
    plan: PartidaPlanificada,
    { hecho, corrector }: { hecho: Hecho; corrector: CorrectorDelRecalculo },
  ): Promise<Resuelta> {
    if (plan.inversaDe) return this.inversor.completar(plan, hecho);
    if (plan.salidaDePuente) return this.salidaConSuAnio(plan, hecho);
    if (plan.haberDelOrigen) return this.reclasificador.completar(plan, hecho);
    if (plan.reclasificaElMovimiento) return this.movimientos.completar(plan, hecho);
    await this.esperarLosCambiosDelOrigen(plan, hecho);
    const corregida = await corrector.completar(plan);
    const delOrigen = await this.cuentasDelOrigen.aplicar(await this.resolutor.completar(corregida, hecho));
    return { partida: await costoManualDeOtroAnio(this.dependencias, delOrigen) };
  }

  /** Una salida de la puente ya completada; el costo manual de un bien de control puede ser de un año anterior. */
  private async salidaConSuAnio(plan: PartidaPlanificada, hecho: Hecho): Promise<Resuelta> {
    const resuelta = await this.salidas.completar(plan, hecho);
    if ('omitida' in resuelta) return resuelta;
    return { ...resuelta, partida: await costoManualDeOtroAnio(this.dependencias, resuelta.partida) };
  }

  /**
   * Lo que sale de las cuentas de un movimiento espera a sus cambios de concepto anteriores: antes, no las diría.
   *
   * @throws ReclasificacionAnteriorPorContabilizar
   */
  private async esperarLosCambiosDelOrigen({ segunElOrigen }: PartidaPlanificada, { evento }: Hecho): Promise<void> {
    if (!segunElOrigen) return;
    const anterior = await anteriorPorContabilizar(this.dependencias, evento, segunElOrigen.origen);
    if (anterior) throw new ReclasificacionAnteriorPorContabilizar(esperaDe(evento, anterior));
  }

  /** Un reproceso no repite la partida que este evento ya tiene (al rearmar las aperturas se conservan algunas). */
  private async yaAsentada({ origen }: PartidaPlanificada, { evento }: Hecho): Promise<boolean> {
    const vigentes = await this.dependencias.origenes.vigentesDe(origen);
    return vigentes.some((partida) => partida.instantanea().hechoEventoId === evento.id);
  }

  /** El aviso de la partida hecha; sin ella, si esperaba la partida de su origen y aún está por contabilizarse, espera. */
  private async despuesDeGenerar(plan: PartidaPlanificada, { evento, contexto }: Hecho, hecha: boolean): Promise<void> {
    if (hecha && plan.aviso) await this.dependencias.hechos.ponerAviso(evento.id, plan.aviso);
    if (!hecha && plan.soloConPartidaVigente && (await this.altaPendiente.existe(plan.origen, contexto)))
      throw new AltaPorContabilizar(evento.nombre);
  }
}
