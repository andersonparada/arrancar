import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { AjustesDeLaCarga, ConfiguracionDeLaCarga } from '../aplicacion/puertos/puertos-de-saldos-iniciales.js';

/** Lee de la configuración (empresa, instalación o predeterminado) lo que la revisión de la carga inicial necesita. */
export class ConfiguracionDeLaCargaEnConfiguracion implements ConfiguracionDeLaCarga {
  async leer({ cuentaId, empresaId }: ContextoEmpresa): Promise<AjustesDeLaCarga> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(clave, destino);
    return {
      politicaDeIndemnizacion: await leer<'ninguna' | 'fiscal'>('planilla.provisiones.indemnizacion'),
      montosEnRevision: await leer<'ninguno' | 'totales'>('planilla.carga_inicial.montos_en_revision'),
      topeDeDiasDeVacaciones: await leer<number>('planilla.carga_inicial.tope_de_dias_de_vacaciones'),
      registraProvisiones: await leer<boolean>('planilla.contabilidad.registrar_provisiones'),
    };
  }
}
