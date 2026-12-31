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
    return {
      incluirManoDeObra: await lector.obtener<boolean>('produccion.costos.incluir_mano_de_obra', destino),
      diferenciaQuePideExplicacion: await lector.obtener<number | null>(
        'produccion.lotes.diferencia_que_pide_explicacion',
        destino,
      ),
      puntosDeAprovechamiento: await lector.obtener<number | null>(
        'produccion.lotes.puntos_de_aprovechamiento',
        destino,
      ),
      codigoAutomatico: await lector.obtener<boolean>('produccion.lotes.codigo_automatico', destino),
    };
  }
}
