import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AVISO_DE_ISR_SIN_PODER_PAGAR,
  avisoDeIsrConDiferencia,
  avisoDeIsrPagadoEnOtroMes,
  avisoDeIsrSinPagar,
  type AvisoDeDeclaracion,
} from '../../../dominio/declaraciones/avisos-de-declaracion.js';
import { exigirMesDeDeclaracion, mesCerrado } from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { proyectarPagoDeIsr, type IsrDelMesDto, type PagoDeIsrDto } from '../../dto/declaracion.dto.js';
import { isrDelMesSinCifras, pagoDeIsrSinCifras } from '../../dto/declaracion-sin-cifras.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { alcanceRestringido } from './alcance-de-declaraciones.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { diferenciasDelIsr } from './diferencias-del-isr.js';
import type { MesDeRetencionDelIsr } from '../../puertos/puertos-de-declaraciones.js';

/** El ISR retenido de un mes (de las planillas aprobadas) y su pago, si ya se hizo. */
export class ConsultarIsrDelMes {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeDeclaraciones,
      'unidadDeTrabajo' | 'consultas' | 'pagosDeIsr' | 'politicas' | 'reloj'
    >,
  ) {}

  /** @throws MesDeDeclaracionInvalido */
  ejecutar(operador: Operador, datos: { mes: string; vista: VistaDeMontos }): Promise<IsrDelMesDto> {
    const mes = exigirMesDeDeclaracion(datos.mes);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const isr = await this.delMes(operador, { mes, vista: datos.vista });
      return (await alcanceRestringido(this.dependencias, operador)) ? isrDelMesSinCifras(isr) : isr;
    });
  }

  private async delMes(operador: Operador, datos: { mes: string; vista: VistaDeMontos }): Promise<IsrDelMesDto> {
    const { mes } = datos;
    const { consultas, pagosDeIsr, politicas } = this.dependencias;
    const por = await politicas.mesDeRetencionDelIsr(operador);
    const retenido = await consultas.isrRetenidoDelMes(mes, por);
    const pago = await pagosDeIsr.vigenteDelMes(mes);
    const sinPagar = por === 'pago' ? await consultas.recibosConIsrSinPagar(mes) : 0;
    const avisos = [
      pago
        ? avisoDeIsrConDiferencia({ mes, retenidoCentavos: retenido, pagadoCentavos: pago.montoCentavos })
        : await this.avisoDeOtroMes({ mes, retenido, por }),
      pago ? null : await this.avisoDeMesSinTerminar(operador, { mes, retenido, por }),
      avisoDeIsrSinPagar(sinPagar),
    ];
    return {
      mes,
      retenido: datos.vista.verMontos ? deCentavos(retenido) : null,
      cifrasOcultas: false,
      pago: pago ? proyectarPagoDeIsr(pago, datos) : null,
      avisos: avisos.filter((aviso): aviso is AvisoDeDeclaracion => aviso !== null),
    };
  }

  /** Lo que no se puede pagar todavía no se ofrece pagar (la empresa decide si se bloquea o solo se avisa). */
  private async avisoDeMesSinTerminar(operador: Operador, { mes, retenido }: PorPagar) {
    const { reloj, politicas } = this.dependencias;
    if (retenido <= 0 || mesCerrado(mes, await reloj.hoy(operador))) return null;
    const bloquea = (await politicas.pagoDelIsrAntesDelCierre(operador)) === 'bloquear';
    return bloquea ? AVISO_DE_ISR_SIN_PODER_PAGAR : null;
  }

  /** Un mes con retenido y sin pago, cuando en otro se pagó de más (el día de entrega pasó el ISR de uno a otro). */
  private async avisoDeOtroMes({ mes, retenido, por }: PorPagar): Promise<AvisoDeDeclaracion | null> {
    if (retenido <= 0) return null;
    const diferencias = await diferenciasDelIsr(this.dependencias, por);
    const otro = diferencias.find(({ codigo, detalle }) => codigo === 'isr_pagado_de_mas' && detalle !== mes);
    return otro ? avisoDeIsrPagadoEnOtroMes({ mes, otroMes: otro.detalle }) : null;
  }
}

interface PorPagar {
  mes: string;
  retenido: number;
  por: MesDeRetencionDelIsr;
}

/** Los pagos del ISR retenido de la empresa, vigentes y anulados. */
export class ListarPagosDeIsr {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeDeclaraciones,
      'unidadDeTrabajo' | 'pagosDeIsr' | 'consultas' | 'politicas'
    >,
  ) {}

  ejecutar(operador: Operador, datos: { vista: VistaDeMontos }): Promise<PagoDeIsrDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const pagos = (await this.dependencias.pagosDeIsr.listar()).map((pago) => proyectarPagoDeIsr(pago, datos));
      return (await alcanceRestringido(this.dependencias, operador)) ? pagos.map(pagoDeIsrSinCifras) : pagos;
    });
  }
}
