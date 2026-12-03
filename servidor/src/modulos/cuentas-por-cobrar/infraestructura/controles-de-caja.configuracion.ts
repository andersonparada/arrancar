import { configuracion } from '../../core/configuracion/contexto.js';
import type { ControlesDeCaja } from '../aplicacion/puertos/puertos-de-arqueos.js';

const aCentavos = (quetzales: number): number => Math.round(quetzales * 100);

/** Lee los controles de la caja con el valor efectivo: empresa, instalación o el predeterminado. */
export class ControlesDeCajaEnConfiguracion implements ControlesDeCaja {
  async toleranciaEnCentavos(cuentaId: string, empresaId: string): Promise<number> {
    const quetzales = await configuracion.lector.obtener<number>('cuentas-por-cobrar.cierre.tolerancia', {
      cuentaId,
      empresaId,
    });
    return aCentavos(quetzales);
  }

  async topeDeGastoEnCentavos(cuentaId: string, empresaId: string): Promise<number> {
    const quetzales = await configuracion.lector.obtener<number>('cuentas-por-cobrar.movimientos.tope_de_gasto', {
      cuentaId,
      empresaId,
    });
    return aCentavos(quetzales);
  }

  arqueoCiego(cuentaId: string, empresaId: string) {
    return configuracion.lector.obtener<'segun_usuarios' | 'siempre' | 'nunca'>(
      'cuentas-por-cobrar.cierre.arqueo_ciego',
      {
        cuentaId,
        empresaId,
      },
    );
  }
}
