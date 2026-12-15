import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDelPagoDeIsrEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import type { PagoDeIsrRetenido } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import { IsrRetenidoPagado, PagoDeIsrAnulado } from '../../../dominio/declaraciones/eventos-de-declaracion.js';
import {
  IsrSinRetencion,
  IsrYaPagado,
  PagoDeIsrYaAnulado,
} from '../../../dominio/declaraciones/errores-de-declaracion.js';
import { avisoDeIsrConDiferencia } from '../../../dominio/declaraciones/avisos-de-declaracion.js';
import { exigirMesDeDeclaracion, exigirMesYaEmpezado } from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { exigirMotivoDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import { proyectarPagoDeIsr, type IsrDelMesDto, type PagoDeIsrDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import {
  ejecutarUnaVezEnPagos,
  exigirBancos,
  exigirMontosParaPagar,
  fechaDeOperacion,
} from '../pagos/dependencias-de-pagos.js';
import { avisosDeBancos } from '../pagos/pagar-por-transferencia.js';
import { RECURSO_DE_ISR, type DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';

export interface SolicitudDePagoDeIsr {
  /** Primer día del mes en que se devengaron las planillas que retuvieron. */
  mes: string;
  claveDeIdempotencia?: string | undefined;
  cuentaBancariaId: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  referencia?: string | null;
}

function datosDelEvento(operador: Operador, pago: PagoDeIsrRetenido): DatosDelPagoDeIsrEnElEvento {
  return {
    empresaId: operador.empresaId,
    pagoId: pago.id,
    mes: pago.mes,
    fecha: pago.fecha,
    movimientoId: pago.movimientoId,
    montoCentavos: pago.montoCentavos,
  };
}

/** El ISR retenido de un mes (de las planillas aprobadas) y su pago, si ya se hizo. */
export class ConsultarIsrDelMes {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeDeclaraciones,
      'unidadDeTrabajo' | 'consultas' | 'pagosDeIsr' | 'politicas'
    >,
  ) {}

  /** @throws MesDeDeclaracionInvalido */
  ejecutar(operador: Operador, datos: { mes: string; vista: VistaDeMontos }): Promise<IsrDelMesDto> {
    const mes = exigirMesDeDeclaracion(datos.mes);
    const { unidadDeTrabajo, consultas, pagosDeIsr, politicas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const retenido = await consultas.isrRetenidoDelMes(mes, await politicas.mesDeRetencionDelIsr(operador));
      const pago = await pagosDeIsr.vigenteDelMes(mes);
      const aviso =
        pago && avisoDeIsrConDiferencia({ mes, retenidoCentavos: retenido, pagadoCentavos: pago.montoCentavos });
      return {
        mes,
        retenido: datos.vista.verMontos ? deCentavos(retenido) : null,
        pago: pago ? proyectarPagoDeIsr(pago, datos) : null,
        avisos: aviso ? [aviso] : [],
      };
    });
  }
}

/** Los pagos del ISR retenido de la empresa, vigentes y anulados. */
export class ListarPagosDeIsr {
  constructor(private readonly dependencias: Pick<DependenciasDeDeclaraciones, 'unidadDeTrabajo' | 'pagosDeIsr'>) {}

  ejecutar(operador: Operador, datos: { vista: VistaDeMontos }): Promise<PagoDeIsrDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
      (await this.dependencias.pagosDeIsr.listar()).map((pago) => proyectarPagoDeIsr(pago, datos)),
    );
  }
}

/**
 * Paga a la SAT el ISR retenido de un mes con **una** nota de débito de Bancos (concepto «Pago de ISR retenido de
 * planilla») por el total que sumaron las planillas aprobadas: lo calcula el servidor, no la solicitud. Un mes tiene un
 * solo pago vigente. Audita `pagar` y publica `planilla.isr_retenido_pagado` en la misma transacción.
 */
export class PagarIsrRetenido {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /**
   * @throws MontosSinPermiso, RequiereBancos, MesDeDeclaracionInvalido, MesDeDeclaracionFuturo, IsrYaPagado,
   *   IsrSinRetencion, FechaDePagoInvalida, PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { solicitud: SolicitudDePagoDeIsr; vista: VistaDeMontos },
  ): Promise<PagoDeIsrDto> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    const mes = exigirMesDeDeclaracion(solicitud.mes);
    const clave = { operador, clave: solicitud.claveDeIdempotencia, operacion: `pagar_isr:${mes}` };
    return ejecutarUnaVezEnPagos(this.dependencias, clave, async () => {
      await exigirBancos(this.dependencias.bancos, operador);
      exigirMesYaEmpezado(mes, await this.dependencias.reloj.hoy(operador));
      if (await this.dependencias.pagosDeIsr.vigenteDelMes(mes)) throw new IsrYaPagado();
      const montoCentavos = await this.retenidoDelMes(operador, mes);
      if (montoCentavos <= 0) throw new IsrSinRetencion();
      const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
      return this.pagar(operador, { solicitud: { ...solicitud, mes }, montoCentavos, fecha, vista });
    });
  }

  private async retenidoDelMes(operador: Operador, mes: string): Promise<number> {
    const { consultas, politicas } = this.dependencias;
    return consultas.isrRetenidoDelMes(mes, await politicas.mesDeRetencionDelIsr(operador));
  }

  private async pagar(
    operador: Operador,
    datos: { solicitud: SolicitudDePagoDeIsr; montoCentavos: number; fecha: string; vista: VistaDeMontos },
  ): Promise<PagoDeIsrDto> {
    const { bancos, pagosDeIsr, auditoria, eventos } = this.dependencias;
    const { solicitud, montoCentavos, fecha, vista } = datos;
    const id = crypto.randomUUID();
    const orden = { beneficiario: 'SAT', montoCentavos, fecha };
    const decision = await bancos.evaluarAprobacion(operador, { ...orden, tipo: 'nota_de_debito' });
    const nota = await bancos.registrarNota(operador, {
      ...orden,
      tipo: 'debito',
      cuentaBancariaId: solicitud.cuentaBancariaId,
      documentoId: id,
      conceptos: [{ claveDeSistema: 'pago_de_isr_retenido', montoCentavos }],
      ...(solicitud.referencia ? { referencia: solicitud.referencia } : {}),
    });
    await pagosDeIsr.agregar({ id, mes: solicitud.mes, montoCentavos, fecha, movimientoId: nota.movimientoId });
    const guardado = (await pagosDeIsr.buscar(id))!;
    await auditoria.registrar({ recurso: RECURSO_DE_ISR, registroId: id, accion: 'pagar', anterior: guardado });
    await eventos.publicar([new IsrRetenidoPagado(datosDelEvento(operador, guardado))]);
    return proyectarPagoDeIsr(guardado, { vista, avisos: avisosDeBancos(nota.avisos, decision.aprobadores) });
  }
}

/**
 * Anula el pago del ISR retenido de un mes con su motivo: ordena a Bancos anular la nota (si lo rechaza, nada cambia) y
 * el mes queda sin pago. Audita `anular` y publica `planilla.pago_de_isr_anulado` con la fecha contable de la reversa.
 */
export class AnularPagoDeIsr {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /**
   * @throws MontosSinPermiso, MotivoDePagoInvalido, RecursoNoEncontrado, PagoDeIsrYaAnulado, FechaDePagoInvalida,
   *   PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { pagoId: string; solicitud: { motivo: string; fecha?: string | null }; vista: VistaDeMontos },
  ): Promise<PagoDeIsrDto> {
    exigirMontosParaPagar(datos.vista);
    const motivo = exigirMotivoDePago(datos.solicitud.motivo);
    const { unidadDeTrabajo, pagosDeIsr } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await pagosDeIsr.bloquear(datos.pagoId);
      if (!pago) throw new RecursoNoEncontrado('El pago del ISR retenido');
      if (pago.estado === 'anulado') throw new PagoDeIsrYaAnulado();
      const fecha = await fechaDeOperacion(this.dependencias, operador, datos.solicitud.fecha);
      await this.anular(operador, { pago, motivo, fecha });
      return proyectarPagoDeIsr((await pagosDeIsr.buscar(pago.id))!, datos);
    });
  }

  /** Anula la nota en Bancos, el pago en Planilla y deja la auditoría y el evento con la fecha contable de la reversa. */
  private async anular(
    operador: Operador,
    datos: { pago: PagoDeIsrRetenido; motivo: string; fecha: string },
  ): Promise<void> {
    const { pagosDeIsr, bancos, auditoria, eventos } = this.dependencias;
    const { pago, motivo, fecha } = datos;
    const hecha = await bancos.anularMovimiento(operador, {
      documentoId: pago.id,
      movimientoId: pago.movimientoId,
      motivo: `Anulado desde Planilla: ${motivo}`,
      fecha,
    });
    const contable = hecha.fechaDelInverso ?? fecha;
    await pagosDeIsr.anular(pago.id, { fecha: contable, motivo });
    await auditoria.registrar({
      recurso: RECURSO_DE_ISR,
      registroId: pago.id,
      accion: 'anular',
      anterior: pago,
      motivo,
    });
    await eventos.publicar([new PagoDeIsrAnulado({ ...datosDelEvento(operador, pago), fechaDeAnulacion: contable })]);
  }
}
