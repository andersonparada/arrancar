import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisoDeIsrConDiferencia,
  avisoDeIsrSinPagar,
  type AvisoDeDeclaracion,
} from '../../../dominio/declaraciones/avisos-de-declaracion.js';
import { exigirMesDeDeclaracion } from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { proyectarPagoDeIsr, type IsrDelMesDto, type PagoDeIsrDto } from '../../dto/declaracion.dto.js';
import { isrDelMesSinCifras, pagoDeIsrSinCifras } from '../../dto/declaracion-sin-cifras.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { alcanceRestringido } from './alcance-de-declaraciones.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';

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
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const isr = await this.delMes(operador, { mes, vista: datos.vista });
      return (await alcanceRestringido(this.dependencias, operador)) ? isrDelMesSinCifras(isr) : isr;
    });
  }

  private async delMes(operador: Operador, datos: { mes: string; vista: VistaDeMontos }): Promise<IsrDelMesDto> {
    const { mes } = datos;
    const { consultas, pagosDeIsr, politicas } = this.dependencias;
    const retenido = await consultas.isrRetenidoDelMes(mes, await politicas.mesDeRetencionDelIsr(operador));
    const pago = await pagosDeIsr.vigenteDelMes(mes);
    const diferencia =
      pago && avisoDeIsrConDiferencia({ mes, retenidoCentavos: retenido, pagadoCentavos: pago.montoCentavos });
    const sinPagar =
      (await politicas.mesDeRetencionDelIsr(operador)) === 'pago' && (await consultas.recibosConIsrSinPagar(mes));
    return {
      mes,
      retenido: datos.vista.verMontos ? deCentavos(retenido) : null,
      cifrasOcultas: false,
      pago: pago ? proyectarPagoDeIsr(pago, datos) : null,
      avisos: [diferencia, sinPagar ? avisoDeIsrSinPagar(sinPagar) : null].filter(
        (aviso): aviso is AvisoDeDeclaracion => Boolean(aviso),
      ),
    };
  }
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
