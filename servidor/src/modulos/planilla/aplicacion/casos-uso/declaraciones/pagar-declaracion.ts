import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeLaDeclaracionEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import { DeclaracionPagada } from '../../../dominio/declaraciones/eventos-de-declaracion.js';
import { exigirMesCerrado, exigirPagable } from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { exigirBancos, exigirMontosParaPagar, fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { avisosDeBancos } from '../pagos/pagar-por-transferencia.js';
import {
  declaracionParaModificar,
  RECURSO_DE_DECLARACIONES,
  type DependenciasDeDeclaraciones,
} from './dependencias-de-declaraciones.js';
import { ejecutarUnaVezConAlcance } from './alcance-de-declaraciones.js';
import { fichaDeLaDeclaracion, fichaDeLaDeclaracionPorId } from './ficha-de-la-declaracion.js';

export interface SolicitudDePagoDeDeclaracion {
  /** Con ella, reintentar el mismo pedido devuelve lo ya hecho en vez de repetirlo (§11). */
  claveDeIdempotencia?: string | undefined;
  /** La cuenta de la empresa de donde sale el pago. */
  cuentaBancariaId: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  referencia?: string | null;
}

/** Lo que el evento informa de una declaración pagada: el total y lo de cada cuota, sin nada de personas. */
export async function datosDelEventoDeDeclaracion(
  { bancos }: Pick<DependenciasDeDeclaraciones, 'bancos'>,
  datos: { operador: Operador; declaracion: DeclaracionDeIgss; pago: { movimientoId: string; fecha: string } },
): Promise<DatosDeLaDeclaracionEnElEvento> {
  const { operador, declaracion, pago } = datos;
  return {
    empresaId: operador.empresaId,
    declaracionId: declaracion.id,
    mes: declaracion.mes,
    fecha: pago.fecha,
    movimientoId: pago.movimientoId,
    cuentaBancariaId: await bancos.cuentaDelMovimiento(pago.movimientoId),
    montoCentavos: declaracion.totalCentavos,
    laboralCentavos: declaracion.laboralCentavos,
    patronalCentavos: declaracion.patronalCentavos,
    irtraCentavos: declaracion.irtraCentavos,
    intecapCentavos: declaracion.intecapCentavos,
  };
}

/**
 * Paga la declaración presentada con **una** nota de débito de Bancos por el total de las cuotas (concepto «Pago de
 * cuotas de IGSS, IRTRA e INTECAP»), a nombre del IGSS. El monto sale de la declaración, nunca de la solicitud. Audita
 * `pagar` y publica `planilla.declaracion_pagada` en la misma transacción; con la misma clave, un reintento no repite el
 * pago. Solo con el mes cerrado: ni hoy ni la fecha del pago pueden ser anteriores al primer día del mes siguiente.
 */
export class PagarDeclaracion {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /**
   * @throws MontosSinPermiso, RequiereBancos, RecursoNoEncontrado, DeclaracionEnOtroEstado, FechaDePagoInvalida,
   *   PeriodoContableCerrado, MesNoCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { declaracionId: string; solicitud: SolicitudDePagoDeDeclaracion; vista: VistaDeMontos },
  ): Promise<DeclaracionDto> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    const clave = {
      operador,
      clave: solicitud.claveDeIdempotencia,
      operacion: `pagar_declaracion:${datos.declaracionId}`,
    };
    return ejecutarUnaVezConAlcance(this.dependencias, clave, async () => {
      await exigirBancos(this.dependencias.bancos, operador);
      const declaracion = await declaracionParaModificar(this.dependencias.declaraciones, datos.declaracionId);
      exigirPagable(declaracion);
      const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
      exigirMesCerrado(declaracion.mes, { hoy: await this.dependencias.reloj.hoy(operador), fecha });
      const nota = await this.ordenarLaNota(operador, { declaracion, solicitud, fecha });
      return this.dejarPagada(operador, { declaracion, nota, fecha, vista });
    });
  }

  private async ordenarLaNota(
    operador: Operador,
    datos: { declaracion: DeclaracionDeIgss; solicitud: SolicitudDePagoDeDeclaracion; fecha: string },
  ) {
    const { bancos } = this.dependencias;
    const { declaracion, solicitud, fecha } = datos;
    const orden = { beneficiario: 'IGSS', montoCentavos: declaracion.totalCentavos, fecha };
    const decision = await bancos.evaluarAprobacion(operador, { ...orden, tipo: 'nota_de_debito' });
    const nota = await bancos.registrarNota(operador, {
      ...orden,
      tipo: 'debito',
      cuentaBancariaId: solicitud.cuentaBancariaId,
      documentoId: declaracion.id,
      conceptos: [{ claveDeSistema: 'pago_de_cuotas_igss', montoCentavos: declaracion.totalCentavos }],
      ...(solicitud.referencia ? { referencia: solicitud.referencia } : {}),
    });
    return { ...nota, aprobadores: decision.aprobadores };
  }

  private async dejarPagada(
    operador: Operador,
    datos: {
      declaracion: DeclaracionDeIgss;
      nota: { movimientoId: string; avisos: string[]; aprobadores: number };
      fecha: string;
      vista: VistaDeMontos;
    },
  ): Promise<DeclaracionDto> {
    const { declaracion, nota, fecha, vista } = datos;
    const antes = await fichaDeLaDeclaracion(this.dependencias, declaracion, { vista });
    await this.dependencias.declaraciones.pagar(declaracion.id, { movimientoId: nota.movimientoId, fecha });
    await this.dejarRastro(operador, { declaracion, antes, pago: { movimientoId: nota.movimientoId, fecha } });
    return fichaDeLaDeclaracionPorId(this.dependencias, declaracion.id, {
      vista,
      avisos: avisosDeBancos(nota.avisos, nota.aprobadores),
    });
  }

  /** La auditoría `pagar` y el evento, en la misma transacción. */
  private async dejarRastro(
    operador: Operador,
    datos: { declaracion: DeclaracionDeIgss; antes: DeclaracionDto; pago: { movimientoId: string; fecha: string } },
  ): Promise<void> {
    const { declaracion, antes, pago } = datos;
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DECLARACIONES,
      registroId: declaracion.id,
      accion: 'pagar',
      anterior: antes,
    });
    await this.dependencias.eventos.publicar([
      new DeclaracionPagada(await datosDelEventoDeDeclaracion(this.dependencias, { operador, declaracion, pago })),
    ]);
  }
}
