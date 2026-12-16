import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaContable, PoliticasContables } from '../aplicacion/puertos/puertos-de-provisiones.js';

/** Lee de la configuración (empresa, instalación o predeterminado) cómo se le pasan los hechos a Contabilidad. */
export class PoliticasContablesEnConfiguracion implements PoliticasContables {
  async leer({ cuentaId, empresaId }: ContextoEmpresa): Promise<PoliticaContable> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(`planilla.contabilidad.${clave}`, destino);
    return {
      detalleDeProvisiones: await leer<PoliticaContable['detalleDeProvisiones']>('detalle_de_provisiones'),
      detalleDeSueldosPorPagar:
        await leer<PoliticaContable['detalleDeSueldosPorPagar']>('detalle_de_sueldos_por_pagar'),
      registrarProvisiones: await leer<boolean>('registrar_provisiones'),
      especieConIva: await leer<PoliticaContable['especieConIva']>('especie_con_iva'),
      ventajaEconomica: await leer<PoliticaContable['ventajaEconomica']>('ventaja_economica'),
      separarNoDeducibles: await leer<boolean>('separar_no_deducibles'),
      liberacionEnProduccion: await leer<PoliticaContable['liberacionEnProduccion']>('liberacion_en_produccion'),
      sobranteDeProvision: await leer<PoliticaContable['sobranteDeProvision']>('sobrante_de_provision'),
    };
  }
}
