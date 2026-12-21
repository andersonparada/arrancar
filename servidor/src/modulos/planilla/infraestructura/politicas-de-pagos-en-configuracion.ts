import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDeCifras } from '../aplicacion/lector-de-cifras.js';
import type { PoliticasDePagos } from '../aplicacion/puertos/puertos-de-pagos.js';
import { ParametroSinVigencia } from '../dominio/errores.js';

/** Lee de la configuración y de la ley lo que las reglas de pago necesitan. */
export class PoliticasDePagosEnConfiguracion implements PoliticasDePagos {
  constructor(private readonly cifras: LectorDeCifras) {}

  diasDeCuentaReciente({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.pagos.dias_de_cuenta_reciente', { cuentaId, empresaId });
  }

  topeDeRetiros({ cuentaId, empresaId }: Operador): Promise<'por_pagar' | 'sin_tope'> {
    return configuracion.lector.obtener('planilla.retiros.tope', { cuentaId, empresaId });
  }

  separacionDeFunciones({ cuentaId, empresaId }: Operador): Promise<'bloquear' | 'avisar'> {
    return configuracion.lector.obtener('planilla.retiros.separacion_de_funciones', { cuentaId, empresaId });
  }

  permitirCobroAlCustodio({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener('planilla.pagos.permitir_cobro_al_custodio', { cuentaId, empresaId });
  }

  /** Sin cifra cargada por soporte (§18) no hay umbral: el aviso de bancarización no se da, porque no se adivina. */
  async umbralDeBancarizacion(fecha: string): Promise<number | null> {
    try {
      return aCentavos((await this.cifras.parametro('umbral_bancarizacion', fecha)).valor);
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }
}
