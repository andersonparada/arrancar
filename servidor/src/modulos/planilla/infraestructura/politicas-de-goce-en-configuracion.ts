import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeGoce, PoliticasDeGoce } from '../aplicacion/puertos/puertos-de-vacaciones.js';

export class PoliticasDeGoceEnConfiguracion implements PoliticasDeGoce {
  async leer({ cuentaId, empresaId }: ContextoEmpresa): Promise<PoliticaDeGoce> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(`planilla.vacaciones.${clave}`, destino);
    return {
      gocePartido: await leer<PoliticaDeGoce['gocePartido']>('goce_partido'),
      diarioTrasAumento: await leer<PoliticaDeGoce['diarioTrasAumento']>('diario_tras_aumento'),
    };
  }
}
