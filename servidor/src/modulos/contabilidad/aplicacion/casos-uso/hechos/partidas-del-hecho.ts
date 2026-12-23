import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import { cargadoPorElOrigen, lineasDesdeElOrigen } from '../../../dominio/hechos/haber-del-origen.js';
import type { ContextoDeReglas, EventoParaRegla, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import type { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import type { HechoQueDepende } from './buscador-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { ResolutorDelOrigen } from './resolutor-del-origen.js';

/** En qué quedó el hecho y, si quedó sin partida y hay algo que revisar, por qué. */
export interface ResultadoDelHecho {
  estado: EstadoDeHecho;
  motivo?: string;
}

/** Arma las partidas de un hecho (completando lo que depende de su origen) y dice en qué estado queda. */
export class PartidasDelHecho {
  private readonly generador: GeneradorDePartida;
  private readonly resolutor: ResolutorDelOrigen;

  constructor(
    private readonly dependencias: DependenciasDeHechos,
    private readonly altaPendiente: BuscadorDeAltaPendiente,
  ) {
    this.generador = new GeneradorDePartida(dependencias);
    this.resolutor = new ResolutorDelOrigen(dependencias);
  }

  /** @throws AltaPorContabilizar si la partida solo se arma sobre una vigente y el alta aún no se contabiliza. */
  async generar(
    operador: Operador,
    datos: { evento: EventoParaRegla; plan: PartidaPlanificada; contexto: ContextoDeReglas },
  ): Promise<ResultadoDelHecho> {
    const { evento, plan, contexto } = datos;
    return this.generarTodas(operador, { evento, partidas: [plan], contexto });
  }

  /** Contabilizado si quedó al menos una; todas van en el mismo punto de guardado. */
  async generarTodas(
    operador: Operador,
    datos: { evento: EventoParaRegla; partidas: PartidaPlanificada[]; contexto: ContextoDeReglas },
  ): Promise<ResultadoDelHecho> {
    const { evento, partidas, contexto } = datos;
    const planes: PartidaPlanificada[] = [];
    for (const plan of partidas) planes.push(await this.completar(plan, { evento, contexto }));
    const hechas = await this.generador.generar(operador, { eventoId: evento.id, planes });
    for (const [indice, plan] of planes.entries())
      await this.despuesDeGenerar(plan, { ...datos, hecha: hechas[indice]! });
    const motivo = planes.map((plan) => plan.motivoSinPartida).find(Boolean);
    return { estado: hechas.includes(true) ? 'contabilizado' : 'sin_partida', motivo };
  }

  /** Lo que la partida toma de lo ya contabilizado. */
  private async completar(plan: PartidaPlanificada, hecho: HechoQueDepende): Promise<PartidaPlanificada> {
    const resuelta = await this.resolutor.completar(plan, hecho);
    return this.conElHaberDelOrigen(await this.conLaCajaDelOrigen(resuelta));
  }

  /** Sin partidas vigentes queda como está: el generador la descarta. */
  private async conElHaberDelOrigen(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    const { haberDelOrigen, origen, lineas } = plan;
    if (!haberDelOrigen) return plan;
    const { origenes, enlaces, proveedores } = this.dependencias;
    const vigentes = await origenes.vigentesDe(origen);
    if (vigentes.length === 0) return plan;
    const cargos = cargadoPorElOrigen(
      vigentes.flatMap((partida) => partida.lineas),
      haberDelOrigen.marca,
    );
    const armador = new ArmadorDeLineas(enlaces, proveedores);
    const destino = await armador.cuentaDeLinea(lineas.find(({ debe }) => debe > 0)!);
    return { ...plan, lineas: lineasDesdeElOrigen(lineas, { cargos, destino }) };
  }

  /** La línea de caja del Haber lleva la cuenta que abonó el origen indicado, si tiene partida vigente. */
  private async conLaCajaDelOrigen(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    if (!plan.cajaDelOrigen) return plan;
    const [original] = await this.dependencias.origenes.vigentesDe(plan.cajaDelOrigen);
    const cuentaId = original?.lineas.find(({ haber }) => haber > 0)?.cuentaId;
    if (!cuentaId) return plan;
    return { ...plan, lineas: plan.lineas.map((linea) => (linea.haber > 0 ? { ...linea, cuentaId } : linea)) };
  }

  /** El aviso de la partida hecha; sin ella, si esperaba la partida de su origen y aún está por contabilizarse, espera. */
  private async despuesDeGenerar(
    plan: PartidaPlanificada,
    { evento, contexto, hecha }: { evento: EventoParaRegla; contexto: ContextoDeReglas; hecha: boolean },
  ): Promise<void> {
    if (hecha && plan.aviso) await this.dependencias.hechos.ponerAviso(evento.id, plan.aviso);
    if (!hecha && plan.soloConPartidaVigente && (await this.altaPendiente.existe(plan.origen, contexto)))
      throw new AltaPorContabilizar(evento.nombre);
  }
}
