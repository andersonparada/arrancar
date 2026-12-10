import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { motivoValido } from '../../../dominio/ciclo-de-vida.js';
import type { DecisionDeCheque } from '../../../dominio/decision-de-cheque-anulado.js';
import { dtoDeDecision } from '../../dto/dto-de-cheques-anulados.js';
import { dtoDeFicha } from '../../dto/ficha-del-documento.dto.js';
import { revisarReglasDeBaja } from '../bajas/preparar-la-baja.js';
import { MODULO_DE_ORIGEN } from '../pagos/orden-a-bancos.js';
import { RECURSO_DE_LA_BANDEJA, type DependenciasDeLaBandeja } from './dependencias-de-la-bandeja.js';
import { eventoDeDeshacer } from './eventos-de-la-bandeja.js';
import { REGLAS_PARA_DESHACER_DEUDA_RECONOCIDA } from './reglas-de-deuda-reconocida.js';

export interface PeticionDeDeshacer {
  movimientoId: string;
  /** De 1 a 300 caracteres. */
  motivo: string;
}

/**
 * Deshace la decisión vigente de un cheque anulado (diseño CP-AP §2.5): el cheque vuelve a pendientes. Si se reconoció, anula el
 * cargo, y solo si no tiene movimientos; si se descartó con un pago sustituto de Bancos, lo desliga (queda «Sin clasificar»).
 * Audita `anular` con la decisión como estaba (y el cargo) y publica `cheque_de_apertura_anulado_deshecho`.
 */
export class DeshacerDecisionDeChequeAnulado {
  constructor(private readonly dependencias: DependenciasDeLaBandeja) {}

  /**
   * @throws MotivoInvalido, RecursoNoEncontrado, DeudaReconocidaConMovimientos y lo que rechacen las reglas de baja del
   * cargo (pagos, contraseña) o Bancos al desligar.
   */
  async ejecutar(operador: Operador, pedido: PeticionDeDeshacer): Promise<void> {
    const motivo = motivoValido(pedido.motivo);
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const eventos = await this.deshacer(operador, pedido.movimientoId, motivo);
      await publicadorEventos.publicar(eventos);
    });
  }

  private async deshacer(operador: Operador, movimientoId: string, motivo: string): Promise<EventoDominio[]> {
    const { bancos, decisiones, auditoria } = this.dependencias;
    const cheque = await bancos.bloquearCheque(movimientoId);
    const decision = await decisiones.vigenteDelCheque(movimientoId);
    if (!cheque || !decision) throw new RecursoNoEncontrado('La decisión sobre el cheque anulado');
    const cargo = await this.deshacerLoDeLaDecision(operador, decision, motivo);
    await decisiones.deshacer(decision.id, { por: operador.usuarioId, motivo });
    await auditoria.registrar({
      recurso: RECURSO_DE_LA_BANDEJA,
      registroId: decision.id,
      accion: 'anular',
      anterior: { decision: dtoDeDecision(decision, cheque), cargo },
      motivo,
    });
    return [eventoDeDeshacer(operador, { ...decision, motivoDeDeshacer: motivo }, cheque)];
  }

  /** Anula el cargo de la deuda reconocida o desliga el pago sustituto; devuelve la ficha del cargo como estaba. */
  private async deshacerLoDeLaDecision(operador: Operador, decision: DecisionDeCheque, motivo: string) {
    const { documentos, pagoSustituto } = this.dependencias;
    if (decision.movimientoDePagoId)
      await pagoSustituto.desligar(operador, {
        origen: { modulo: MODULO_DE_ORIGEN, documentoId: decision.id },
        movimientoId: decision.movimientoDePagoId,
        motivo,
      });
    if (!decision.documentoId) return null;
    const guardado = (await documentos.buscarPorId(decision.documentoId, true))!;
    await revisarReglasDeBaja(REGLAS_PARA_DESHACER_DEUDA_RECONOCIDA, guardado);
    const estabaAutorizado = guardado.documento.estado === 'autorizado';
    await documentos.anular(guardado.documento.id, { anuladoPor: operador.usuarioId, motivo, estabaAutorizado });
    return dtoDeFicha(guardado);
  }
}
