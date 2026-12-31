import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  DecisionNoAdmitida,
  decisionesDe,
  esDeDebito,
  MotivoDeLaDecisionRequerido,
  type DecisionDeNotaRechazada,
} from '../../../dominio/nota-rechazada-por-la-sat.js';
import {
  RECURSOS_DE_LAS_NOTAS,
  type DependenciasDeNotasRechazadas,
} from '../../apoyo/notas-rechazadas/dependencias.js';
import { dejarSinEfectoElCobro } from '../../apoyo/notas-rechazadas/dejar-sin-efecto.js';
import { hechosDe } from '../../apoyo/notas-rechazadas/hechos.js';
import { tomarNotaRechazada, type PedidoSobreNotaRechazada } from '../../apoyo/notas-rechazadas/tomar.js';
import { volverACobrar } from '../../apoyo/notas-rechazadas/volver-a-cobrar.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';

export interface DecisionSobreNotaRechazada extends PedidoSobreNotaRechazada {
  decision: DecisionDeNotaRechazada;
  motivo: string;
  autorizacionId?: string | null | undefined;
}

interface Tomada {
  venta: VentaPorDevolver;
  nota: NotaRechazadaGuardada;
}

/** Lo que se hace con la nota que la SAT rechazó, con motivo (dictamen, caso 2). */
export class DecidirNotaRechazada extends CasoDeUsoConFuncion<DecisionSobreNotaRechazada, void> {
  readonly requisito = bajandoElDinero(
    segunLaOperacion('Decide sobre una venta ya hecha; puede mover la cartera, así que toma su candado.'),
  );

  constructor(private readonly dependencias: DependenciasDeNotasRechazadas) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado, DecisionNoAdmitida, MotivoDeLaDecisionRequerido y, al dejar sin efecto un cobro, las de
   *   la segunda persona y las de anular en el Libro y en la cartera.
   */
  protected async correr(operador: Operador, pedido: DecisionSobreNotaRechazada): Promise<void> {
    const motivo = pedido.motivo.trim();
    if (motivo.length < 5) throw new MotivoDeLaDecisionRequerido();
    const tomada = await tomarNotaRechazada(this.dependencias, operador, pedido);
    if (!decisionesDe(hechosDe(tomada.nota)).includes(pedido.decision)) throw new DecisionNoAdmitida();
    await this.confirmarElMes(operador, tomada.nota, motivo);
    const autorizadorId = await this.aplicar(operador, tomada, { ...pedido, motivo });
    await this.anotar(operador, tomada.nota, { decision: pedido.decision, motivo, autorizadorId });
  }

  /** La de crédito de un mes declarado deja de rebajar cuando alguien lo confirma, en su mes. */
  private async confirmarElMes(operador: Operador, nota: NotaRechazadaGuardada, motivo: string): Promise<void> {
    if (esDeDebito(nota.tipoDte) || nota.sinRebajarEn) return;
    const { ordenes, rechazadas, ahora } = this.dependencias;
    const documentoId = nota.documentoDeLibroId;
    await ordenes.dejarSinEfecto(operador, { documentoId, motivo, motivoDelMesDeclarado: motivo });
    await rechazadas.anotar(nota.id, { sinRebajarEn: ahora() });
  }

  private async aplicar(
    operador: Operador,
    { venta, nota }: Tomada,
    { decision, motivo, autorizacionId }: DecisionSobreNotaRechazada,
  ): Promise<string | null> {
    if (decision === 'volver_a_cobrar') await volverACobrar(this.dependencias, operador, { nota, motivo });
    if (decision !== 'sin_efecto') return null;
    const pedido = { venta, nota, motivo, autorizacionId: autorizacionId ?? null };
    return dejarSinEfectoElCobro(this.dependencias, operador, pedido);
  }

  private async anotar(
    operador: Operador,
    nota: NotaRechazadaGuardada,
    datos: { decision: DecisionDeNotaRechazada; motivo: string; autorizadorId: string | null },
  ): Promise<void> {
    const { rechazadas, ordenes, auditoria, ahora } = this.dependencias;
    const recurso = RECURSOS_DE_LAS_NOTAS[nota.origen];
    await rechazadas.anotar(nota.id, { ...datos, decididaPor: operador.usuarioId, decididaEn: ahora() });
    await ordenes.resolver(operador, recurso, nota.origenId);
    await auditoria.registrar({
      ...{ recurso, registroId: nota.origenId, motivo: datos.motivo },
      ...{ accion: datos.decision === 'mantener' ? 'confirmar' : 'anular', anterior: nota },
    });
  }
}
