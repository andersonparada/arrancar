import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeCosechas, ParametrosDeCosecha } from '../aplicacion/puertos/cosechas.js';

type Destino = { cuentaId: string; empresaId: string };

/** Lee de la configuración por niveles lo que la empresa fijó para sus cosechas (`cultivos.cosecha.*`, `cultivos.cosechas.*`, `cultivos.carencia.*`). */
export class ConfiguracionDeCosechasEnConfiguracion implements ConfiguracionDeCosechas {
  async obtener({ cuentaId, empresaId }: Destino): Promise<ParametrosDeCosecha> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(clave, destino);
    const costoProvisional = await leer<ParametrosDeCosecha['costoProvisional']>('cultivos.cosecha.costo_provisional');
    const carencia = await leer<boolean>('cultivos.carencia.bloquear_cosecha');
    const avisarCosto = await leer<boolean>('cultivos.cosechas.avisar_costo_sin_absorber');
    return {
      ...(await this.trasElCierre(leer)),
      ...(await this.deLaParcela(leer)),
      ...(await this.deLosCoproductos(leer)),
      costoProvisional,
      bloquearPorCarencia: carencia,
      avisarCostoSinAbsorber: avisarCosto,
    };
  }

  /** Cómo se costean los coproductos y subproductos, y qué pasa sin producción esperada. */
  private async deLosCoproductos(leer: <T>(clave: string) => Promise<T>) {
    const coproductoAparte = await leer<ParametrosDeCosecha['coproductoAparte']>('cultivos.cosechas.coproducto_aparte');
    const subproductoAparte = await leer<ParametrosDeCosecha['subproductoAparte']>(
      'cultivos.cosechas.subproducto_aparte',
    );
    const umbralSubproductoImportante = await leer<number>('cultivos.cosechas.umbral_subproducto_importante');
    const sinProduccionEsperada = await leer<ParametrosDeCosecha['sinProduccionEsperada']>(
      'cultivos.cosechas.sin_produccion_esperada',
    );
    return { coproductoAparte, subproductoAparte, umbralSubproductoImportante, sinProduccionEsperada };
  }

  /** Si se pide la parcela de la cosecha y con qué base sale la renta en porcentaje. */
  private async deLaParcela(leer: <T>(clave: string) => Promise<T>) {
    const pedirParcela = await leer<ParametrosDeCosecha['pedirParcela']>('cultivos.cosechas.pedir_parcela');
    const baseDeLaCosecha = await leer<ParametrosDeCosecha['baseDeLaCosecha']>(
      'cultivos.renta_en_especie.base_de_la_cosecha',
    );
    return { pedirParcela, baseDeLaCosecha };
  }

  /** Lo que la empresa fijó para los subproductos que llegan con el ciclo cerrado. */
  private async trasElCierre(leer: <T>(clave: string) => Promise<T>) {
    const subproductoTrasCierre = await leer<ParametrosDeCosecha['subproductoTrasCierre']>(
      'cultivos.cosechas.subproducto_tras_cierre',
    );
    const diasSubproductoTrasCierre = await leer<number>('cultivos.cosechas.dias_subproducto_tras_cierre');
    return { subproductoTrasCierre, diasSubproductoTrasCierre };
  }
}
