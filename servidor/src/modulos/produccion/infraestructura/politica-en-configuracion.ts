import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type {
  LectorDePoliticaDeProduccion,
  PoliticaDeProduccion,
} from '../aplicacion/puertos/politica-de-produccion.js';

export class PoliticaDeProduccionEnConfiguracion implements LectorDePoliticaDeProduccion {
  async paraEmpresa({ cuentaId, empresaId }: Operador): Promise<PoliticaDeProduccion> {
    const { lector } = configuracion;
    const destino = { cuentaId, empresaId };
    return { incluirManoDeObra: await lector.obtener<boolean>('produccion.costos.incluir_mano_de_obra', destino) };
  }
}
