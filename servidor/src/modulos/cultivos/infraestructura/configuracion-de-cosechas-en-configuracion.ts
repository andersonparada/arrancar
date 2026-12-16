import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeCosechas, ParametrosDeCosecha } from '../aplicacion/puertos/cosechas.js';

type Destino = { cuentaId: string; empresaId: string };

/** Lee de la configuración por niveles lo que la empresa fijó para sus cosechas (`cultivos.cosecha.*`, `cultivos.cosechas.*`, `cultivos.carencia.*`). */
export class ConfiguracionDeCosechasEnConfiguracion implements ConfiguracionDeCosechas {
  async obtener({ cuentaId, empresaId }: Destino): Promise<ParametrosDeCosecha> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(clave, destino);
    const [costoProvisional, carencia, coproductoAparte, subproductoAparte, umbral, sinProduccion, avisarCosto] =
      await Promise.all([
        leer<ParametrosDeCosecha['costoProvisional']>('cultivos.cosecha.costo_provisional'),
        leer<boolean>('cultivos.carencia.bloquear_cosecha'),
        leer<ParametrosDeCosecha['coproductoAparte']>('cultivos.cosechas.coproducto_aparte'),
        leer<ParametrosDeCosecha['subproductoAparte']>('cultivos.cosechas.subproducto_aparte'),
        leer<number>('cultivos.cosechas.umbral_subproducto_importante'),
        leer<ParametrosDeCosecha['sinProduccionEsperada']>('cultivos.cosechas.sin_produccion_esperada'),
        leer<boolean>('cultivos.cosechas.avisar_costo_sin_absorber'),
      ]);
    return {
      costoProvisional,
      bloquearPorCarencia: carencia,
      coproductoAparte,
      subproductoAparte,
      umbralSubproductoImportante: umbral,
      sinProduccionEsperada: sinProduccion,
      avisarCostoSinAbsorber: avisarCosto,
    };
  }
}
