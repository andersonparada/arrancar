import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { centesimasProvisionadas } from '../../../dominio/calculo/provisiones.js';
import { ParametroSinVigencia } from '../../../dominio/errores.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import type { LectorDeReservaDeIndemnizacion } from '../../puertos/puertos-del-estimado.js';

interface Dependencias {
  reserva: LectorDeReservaDeIndemnizacion;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  reloj: Reloj;
}

/**
 * Lo que la empresa provisiona hoy sobre el salario. Cultivos lo pide por el mediador para estimar la mano de obra
 * pendiente cuando la empresa no fijó su propio porcentaje.
 */
export class PrestacionesQueSeProvisionan {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador): Promise<{ factorDePrestaciones: number }> {
    const lleva = await this.dependencias.reserva.lleva(operador);
    const cifra = lleva ? await this.cifraDeIndemnizacion(operador) : null;
    return { factorDePrestaciones: centesimasProvisionadas(cifra) };
  }

  /** Sin cifra cargada no se estima la indemnización: el cálculo de la planilla es quien la exige. */
  private async cifraDeIndemnizacion(operador: Operador): Promise<string | null> {
    const { cifras, reloj } = this.dependencias;
    try {
      const fecha = await reloj.hoy(operador);
      return (await cifras.parametro('provision_indemnizacion_fiscal_pct', fecha)).valor;
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }
}
