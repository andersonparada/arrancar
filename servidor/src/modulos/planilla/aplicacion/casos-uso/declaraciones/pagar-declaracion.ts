import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeLaDeclaracionEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import { DeclaracionPagada } from '../../../dominio/declaraciones/eventos-de-declaracion.js';
import { exigirMesCerrado, exigirPagable } from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import { montoAPagar, motivoDeLosRecargos } from '../../../dominio/declaraciones/cierre-de-la-boleta.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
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
  /** Los recargos que de verdad se cobraron (la mora aparece después); por omisión, los de la boleta. */
  recargos?: string | null;
  /** Obligatorio si los recargos no son los de la boleta presentada. */
  motivoDeLosRecargos?: string | null;
}

export interface PagoHecho {
  movimientoId: string;
  fecha: string;
  /** Los recargos que se pagaron con la boleta. */
  recargosCentavos: number;
}

/** La cifra del portal más los recargos que se confirman al pagar. */
const montoDe = (declaracion: DeclaracionDeIgss, recargosCentavos: number) =>
  montoAPagar({ ...declaracion, recargosAlPagarCentavos: recargosCentavos });

/** Los recargos que se pagan (los de la boleta si no se confirman otros) y, si cambian, su motivo para la auditoría. */
function recargosDelPago(declaracion: DeclaracionDeIgss, solicitud: SolicitudDePagoDeDeclaracion) {
  const { recargosCentavos: presentadosCentavos } = declaracion;
  const recargosCentavos = solicitud.recargos ? aCentavos(solicitud.recargos) : presentadosCentavos;
  const cambio = { presentadosCentavos, pagadosCentavos: recargosCentavos };
  return {
    recargosCentavos,
    motivo: motivoDeLosRecargos({ ...cambio, motivo: solicitud.motivoDeLosRecargos ?? null }),
  };
}

/** Lo que el evento informa de una declaración pagada: el total y lo de cada cuota, sin nada de personas. */
export async function datosDelEventoDeDeclaracion(
  { bancos }: Pick<DependenciasDeDeclaraciones, 'bancos'>,
  datos: { operador: Operador; declaracion: DeclaracionDeIgss; pago: PagoHecho },
): Promise<DatosDeLaDeclaracionEnElEvento> {
  const { operador, declaracion, pago } = datos;
  const { montoCentavos, redondeoCentavos } = montoDe(declaracion, pago.recargosCentavos);
  return {
    empresaId: operador.empresaId,
    declaracionId: declaracion.id,
    mes: declaracion.mes,
    fecha: pago.fecha,
    movimientoId: pago.movimientoId,
    cuentaBancariaId: await bancos.cuentaDelMovimiento(pago.movimientoId),
    montoCentavos,
    ajusteCentavos: declaracion.ajusteCentavos,
    redondeoAFavorCentavos: redondeoCentavos,
    laboralCentavos: declaracion.laboralCentavos,
    patronalCentavos: declaracion.patronalCentavos,
    irtraCentavos: declaracion.irtraCentavos,
    intecapCentavos: declaracion.intecapCentavos,
  };
}

/**
 * Paga la declaración presentada con **una** nota de débito de Bancos por la cifra del portal (concepto «Pago de cuotas
 * de IGSS, IRTRA e INTECAP»), a nombre del IGSS. El monto sale de la boleta anotada al presentar; de la solicitud solo
 * salen los recargos confirmados, porque la mora puede aparecer después. Audita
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
      const { recargosCentavos, motivo } = recargosDelPago(declaracion, solicitud);
      const nota = await this.ordenarLaNota(operador, { declaracion, solicitud, fecha, recargosCentavos });
      return this.dejarPagada(operador, { declaracion, nota, fecha, vista, recargosCentavos, motivo });
    });
  }

  private async ordenarLaNota(
    operador: Operador,
    datos: {
      declaracion: DeclaracionDeIgss;
      solicitud: SolicitudDePagoDeDeclaracion;
      fecha: string;
      recargosCentavos: number;
    },
  ) {
    const { bancos } = this.dependencias;
    const { declaracion, solicitud, fecha, recargosCentavos } = datos;
    const { montoCentavos } = montoDe(declaracion, recargosCentavos);
    const orden = { beneficiario: 'IGSS', montoCentavos, fecha };
    const decision = await bancos.evaluarAprobacion(operador, { ...orden, tipo: 'nota_de_debito' });
    const nota = await bancos.registrarNota(operador, {
      ...orden,
      tipo: 'debito',
      cuentaBancariaId: solicitud.cuentaBancariaId,
      documentoId: declaracion.id,
      conceptos: [{ claveDeSistema: 'pago_de_cuotas_igss', montoCentavos }],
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
      recargosCentavos: number;
      motivo: string | null;
    },
  ): Promise<DeclaracionDto> {
    const { declaracion, nota, fecha, vista, recargosCentavos, motivo } = datos;
    const antes = await fichaDeLaDeclaracion(this.dependencias, declaracion, { vista });
    const pago = { movimientoId: nota.movimientoId, fecha, recargosCentavos };
    await this.dependencias.declaraciones.pagar(declaracion.id, pago);
    await this.dejarRastro(operador, { declaracion, antes, pago, motivo });
    return fichaDeLaDeclaracionPorId(this.dependencias, declaracion.id, {
      vista,
      avisos: avisosDeBancos(nota.avisos, nota.aprobadores),
    });
  }

  /** La auditoría `pagar` y el evento, en la misma transacción. */
  private async dejarRastro(
    operador: Operador,
    datos: { declaracion: DeclaracionDeIgss; antes: DeclaracionDto; pago: PagoHecho; motivo: string | null },
  ): Promise<void> {
    const { declaracion, antes, pago, motivo } = datos;
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DECLARACIONES,
      registroId: declaracion.id,
      accion: 'pagar',
      anterior: antes,
      motivo,
    });
    await this.dependencias.eventos.publicar([
      new DeclaracionPagada(await datosDelEventoDeDeclaracion(this.dependencias, { operador, declaracion, pago })),
    ]);
  }
}
