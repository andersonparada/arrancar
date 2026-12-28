import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDelPagoDeIsrEnElEvento } from '../../../../core/contratos/planilla-retenciones.contratos.js';
import type { PagoDeIsrRetenido } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import { IsrRetenidoPagado } from '../../../dominio/declaraciones/eventos-de-declaracion.js';
import { IsrSinRetencion, IsrYaPagado, MesNoCerrado } from '../../../dominio/declaraciones/errores-de-declaracion.js';
import {
  avisoDeIsrAntesDelCierre,
  type AvisoDeDeclaracion,
} from '../../../dominio/declaraciones/avisos-de-declaracion.js';
import {
  exigirMesDeDeclaracion,
  exigirMesYaEmpezado,
  mesCerrado,
} from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { proyectarPagoDeIsr, type PagoDeIsrDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { exigirBancos, exigirMontosParaPagar, fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { avisosDeBancos } from '../pagos/pagar-por-transferencia.js';
import { RECURSO_DE_ISR, type DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { ejecutarUnaVezConAlcance } from './alcance-de-declaraciones.js';

export interface SolicitudDePagoDeIsr {
  /** Primer día del mes en que se devengaron las planillas que retuvieron. */
  mes: string;
  claveDeIdempotencia?: string | undefined;
  cuentaBancariaId: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  referencia?: string | null;
}

/** Lo que el evento informa de un pago de ISR retenido. */
export async function datosDelEventoDeIsr(
  { bancos }: Pick<DependenciasDeDeclaraciones, 'bancos'>,
  datos: { operador: Operador; pago: PagoDeIsrRetenido },
): Promise<DatosDelPagoDeIsrEnElEvento> {
  const { operador, pago } = datos;
  return {
    empresaId: operador.empresaId,
    pagoId: pago.id,
    mes: pago.mes,
    fecha: pago.fecha,
    movimientoId: pago.movimientoId,
    cuentaBancariaId: await bancos.cuentaDelMovimiento(pago.movimientoId),
    montoCentavos: pago.montoCentavos,
  };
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
   *   IsrSinRetencion, FechaDePagoInvalida, PeriodoContableCerrado, MesNoCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { solicitud: SolicitudDePagoDeIsr; vista: VistaDeMontos },
  ): Promise<PagoDeIsrDto> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    const mes = exigirMesDeDeclaracion(solicitud.mes);
    const clave = { operador, clave: solicitud.claveDeIdempotencia, operacion: `pagar_isr:${mes}` };
    return ejecutarUnaVezConAlcance(this.dependencias, clave, async () => {
      await exigirBancos(this.dependencias.bancos, operador);
      const antes = await this.exigirMesPagable(operador, mes);
      if (await this.dependencias.pagosDeIsr.vigenteDelMes(mes)) throw new IsrYaPagado();
      const montoCentavos = await this.retenidoDelMes(operador, mes);
      if (montoCentavos <= 0) throw new IsrSinRetencion();
      const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
      return this.pagar(operador, { solicitud: { ...solicitud, mes }, montoCentavos, fecha, vista, antes });
    });
  }

  /** El mes ya empezó; si no terminó, se bloquea o se avisa según la empresa. Devuelve el aviso, si lo hay. */
  private async exigirMesPagable(operador: Operador, mes: string): Promise<AvisoDeDeclaracion[]> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    exigirMesYaEmpezado(mes, hoy);
    if (mesCerrado(mes, hoy)) return [];
    if ((await this.dependencias.politicas.pagoDelIsrAntesDelCierre(operador)) === 'bloquear') {
      throw new MesNoCerrado(
        'Ese mes todavía no termina: espere al mes siguiente para pagar el ISR retenido completo.',
      );
    }
    return [avisoDeIsrAntesDelCierre(mes)];
  }

  private async retenidoDelMes(operador: Operador, mes: string): Promise<number> {
    const { consultas, politicas } = this.dependencias;
    return consultas.isrRetenidoDelMes(mes, await politicas.mesDeRetencionDelIsr(operador));
  }

  /** La nota de débito de Bancos a nombre de la SAT, con la decisión de aprobación. */
  private async ordenarLaNota(
    operador: Operador,
    datos: { id: string; solicitud: SolicitudDePagoDeIsr; montoCentavos: number; fecha: string },
  ) {
    const { bancos } = this.dependencias;
    const { id, solicitud, montoCentavos, fecha } = datos;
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
    return { ...nota, aprobadores: decision.aprobadores };
  }

  private async pagar(
    operador: Operador,
    datos: {
      solicitud: SolicitudDePagoDeIsr;
      montoCentavos: number;
      fecha: string;
      vista: VistaDeMontos;
      antes: AvisoDeDeclaracion[];
    },
  ): Promise<PagoDeIsrDto> {
    const { pagosDeIsr, auditoria, eventos } = this.dependencias;
    const { solicitud, montoCentavos, fecha, vista } = datos;
    const id = crypto.randomUUID();
    const nota = await this.ordenarLaNota(operador, { id, solicitud, montoCentavos, fecha });
    await pagosDeIsr.agregar({ id, mes: solicitud.mes, montoCentavos, fecha, movimientoId: nota.movimientoId });
    const guardado = (await pagosDeIsr.buscar(id))!;
    await auditoria.registrar({ recurso: RECURSO_DE_ISR, registroId: id, accion: 'pagar', anterior: guardado });
    await eventos.publicar([
      new IsrRetenidoPagado(await datosDelEventoDeIsr(this.dependencias, { operador, pago: guardado })),
    ]);
    return proyectarPagoDeIsr(guardado, {
      vista,
      avisos: [...datos.antes, ...avisosDeBancos(nota.avisos, nota.aprobadores)],
    });
  }
}
