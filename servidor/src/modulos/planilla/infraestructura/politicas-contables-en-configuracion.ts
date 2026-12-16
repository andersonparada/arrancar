import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type {
  PoliticaContable,
  PoliticasContables,
  VigenciaDeProvisiones,
  VigenciasDeProvisiones,
} from '../aplicacion/puertos/puertos-de-provisiones.js';

/**
 * Si se registraban las provisiones en una fecha: el último cambio que ya regía; antes del primero, lo que valía antes de
 * él; sin cambios guardados, el valor configurado. Así un mismo mes nunca queda mezclado.
 */
export function registrabaProvisiones(
  vigencias: readonly VigenciaDeProvisiones[],
  fecha: string,
  configurado: boolean,
): boolean {
  const delRegistro = vigencias.filter(({ variable }) => variable === 'registrar_provisiones');
  const primera = delRegistro[0];
  if (primera === undefined) return configurado;
  const rige = delRegistro.filter(({ rigeDesde }) => rigeDesde <= fecha).at(-1);
  return rige === undefined ? primera.anterior : rige.registrar;
}

/** Lee de la configuración (empresa, instalación o predeterminado) cómo se le pasan los hechos a Contabilidad. */
export class PoliticasContablesEnConfiguracion implements PoliticasContables {
  constructor(private readonly vigencias: VigenciasDeProvisiones) {}

  async leer({ cuentaId, empresaId }: ContextoEmpresa, fecha?: string): Promise<PoliticaContable> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(`planilla.${clave}`, destino);
    const contable = <T>(clave: string) => leer<T>(`contabilidad.${clave}`);
    const configurado = await contable<boolean>('registrar_provisiones');
    return {
      detalleDeProvisiones: await contable<PoliticaContable['detalleDeProvisiones']>('detalle_de_provisiones'),
      detalleDeSueldosPorPagar:
        await contable<PoliticaContable['detalleDeSueldosPorPagar']>('detalle_de_sueldos_por_pagar'),
      registrarProvisiones:
        fecha === undefined ? configurado : registrabaProvisiones(await this.vigencias.listar(), fecha, configurado),
      especieConIva: await contable<PoliticaContable['especieConIva']>('especie_con_iva'),
      ventajaEconomica: await contable<PoliticaContable['ventajaEconomica']>('ventaja_economica'),
      separarNoDeducibles: await contable<boolean>('separar_no_deducibles'),
      liberacionEnProduccion: await contable<PoliticaContable['liberacionEnProduccion']>('liberacion_en_produccion'),
      sobranteDeProvision: await contable<PoliticaContable['sobranteDeProvision']>('sobrante_de_provision'),
      indemnizacionEnTodaTerminacion: await leer<boolean>('provisiones.indemnizacion_en_toda_terminacion'),
    };
  }
}
