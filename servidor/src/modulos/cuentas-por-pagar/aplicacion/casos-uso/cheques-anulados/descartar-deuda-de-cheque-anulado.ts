import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { motivoValido } from '../../../dominio/ciclo-de-vida.js';
import type { ChequeAnulado } from '../../../dominio/decision-de-cheque-anulado.js';
import {
  datosDeDescarte,
  type ContextoDelDescarte,
  type DatosDeDescarte,
  type PeticionDeDescarte,
} from '../../../dominio/descarte-de-cheque-anulado.js';
import { ProveedorNoDisponible } from '../../../dominio/errores-de-saldos-iniciales.js';
import type { DecisionDeChequeDto } from '../../dto/cheques-anulados.dto.js';
import { dtoDeDecision } from '../../dto/dto-de-cheques-anulados.js';
import {
  bloquearChequePendiente,
  datosDelCheque,
  inicioDeOperaciones,
  type DependenciasDeLaBandeja,
} from './dependencias-de-la-bandeja.js';
import { eventoDeDecision } from './eventos-de-la-bandeja.js';
import { MODULO_DE_ORIGEN } from '../pagos/orden-a-bancos.js';

export interface PeticionDeDescartar extends PeticionDeDescarte {
  movimientoId: string;
  /** De 1 a 300 caracteres. */
  motivo: string;
}

/**
 * Descarta la deuda de un cheque de apertura anulado con su causa (diseño CP-AP §2.5): `ya_pagada` (liga el pago sustituto
 * de Bancos con el concepto `pago_a_proveedor`, o cita el documento del módulo que pagó en efectivo), `pagada_antes_del_corte`,
 * `no_se_debe` o `prescrita` (la fecha la elige el usuario). Es un alta: sin auditoría. Publica
 * `cheque_de_apertura_anulado_decidido`.
 */
export class DescartarDeudaDeChequeAnulado {
  constructor(private readonly dependencias: DependenciasDeLaBandeja) {}

  /**
   * @throws MotivoInvalido, RecursoNoEncontrado, ChequeDeAperturaYaDecidido, DatoDeDecisionInvalido, ProveedorNoDisponible,
   * FechaDePrescripcionInvalida, FechaDelPagoSustitutoInvalida, PagoSustitutoRegistradoAqui y lo que rechace Bancos
   * (PagoSustitutoNoLigable, PagoSustitutoConOrigen).
   */
  async ejecutar(operador: Operador, pedido: PeticionDeDescartar): Promise<DecisionDeChequeDto> {
    const motivo = motivoValido(pedido.motivo);
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { dto, eventos } = await this.descartar(operador, pedido, motivo);
      await publicadorEventos.publicar(eventos);
      return dto;
    });
  }

  private async descartar(operador: Operador, pedido: PeticionDeDescartar, motivo: string) {
    const cheque = await bloquearChequePendiente(this.dependencias, pedido.movimientoId);
    const datos = datosDeDescarte(pedido, await this.contexto(operador, cheque));
    await this.exigirProveedor(datos);
    const id = crypto.randomUUID();
    const pago = await this.ligarPagoSustituto(operador, { id, datos, cheque });
    const decision = await this.dependencias.decisiones.agregar(id, {
      ...datosDelCheque(cheque),
      ...datos,
      decision: 'descartada',
      documentoId: null,
      fecha: pago?.fecha ?? datos.fecha!,
      motivo,
    });
    const eventos: EventoDominio[] = [eventoDeDecision(operador, decision, cheque)];
    return { dto: dtoDeDecision(decision, cheque, { avisos: pago?.avisos ?? [] }), eventos };
  }

  private async contexto(operador: Operador, cheque: ChequeAnulado): Promise<ContextoDelDescarte> {
    const { reloj, cargaInicial } = this.dependencias;
    return {
      fechaDelInverso: cheque.fechaDelInverso,
      hoy: await reloj.hoy(operador),
      inicio: await inicioDeOperaciones(cargaInicial, operador),
    };
  }

  private async exigirProveedor({ proveedorId }: DatosDeDescarte): Promise<void> {
    if (proveedorId && !(await this.dependencias.proveedores.datosDe(proveedorId))) throw new ProveedorNoDisponible();
  }

  /** Con cuenta bancaria, el movimiento de Bancos pasa a ser de esta decisión y de él sale la fecha. */
  private async ligarPagoSustituto(
    operador: Operador,
    { id, datos, cheque }: { id: string; datos: DatosDeDescarte; cheque: ChequeAnulado },
  ): Promise<{ fecha: string; avisos: string[] } | null> {
    if (!datos.movimientoDePagoId) return null;
    const ligado = await this.dependencias.pagoSustituto.ligar(operador, {
      origen: { modulo: MODULO_DE_ORIGEN, documentoId: id },
      movimientoId: datos.movimientoDePagoId,
      montoEsperadoCentavos: cheque.montoCentavos,
    });
    return { fecha: ligado.fecha, avisos: ligado.avisos.map(({ mensaje }) => mensaje) };
  }
}
