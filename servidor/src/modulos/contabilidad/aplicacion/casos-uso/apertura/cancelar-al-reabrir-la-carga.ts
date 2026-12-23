import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CancelarAperturas } from './cancelar-aperturas.js';
import type { DependenciasDeApertura } from './dependencias-de-apertura.js';

export const MOTIVO_DE_LA_REAPERTURA = 'Se reabrió la carga inicial de la empresa';

/**
 * Atiende `empresas.carga_por_reabrir` (dentro de la transacción de la reapertura): cancela las aperturas armadas, que
 * salían de saldos iniciales que ahora pueden cambiar. Si el período de alguna ya está cerrado, el error deshace la
 * reapertura (veto); igual si hay un mes cerrado desde el del inicio. Sin aperturas armadas no hace nada.
 */
export class CancelarAperturasAlReabrirLaCarga {
  constructor(
    private readonly dependencias: Pick<DependenciasDeApertura, 'unidadDeTrabajo' | 'inicios'>,
    private readonly cancelar: Pick<CancelarAperturas, 'ejecutar'>,
  ) {}

  /**
   * @throws MesesCerradosDesdeLaApertura si algún mes desde el del inicio está cerrado o es definitivo.
   * @throws PeriodoContableCerrado o PeriodoDefinitivo si el mes de una apertura ya no admite cambios.
   */
  ejecutar(operador: Operador): Promise<void> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener('exclusivo');
      if (!inicio?.tieneLaAperturaArmada) return;
      await this.cancelar.ejecutar(operador, { inicio, motivo: MOTIVO_DE_LA_REAPERTURA });
    });
  }
}
