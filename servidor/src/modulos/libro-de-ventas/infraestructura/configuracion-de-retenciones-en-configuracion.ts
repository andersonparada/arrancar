import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDeConfiguracionDeRetenciones } from '../aplicacion/puertos/puertos-de-retenciones.js';
import {
  CLAVES_DE_RETENCIONES,
  configuracionDeRetenciones,
  type ConfiguracionDeRetenciones,
} from '../dominio/retenciones/configuracion-de-retenciones.js';

/** Las tasas y mínimos son los de Libro de compras: la ley es una sola y soporte la cambia en un lugar (VC-P9). */
export class ConfiguracionDeRetencionesEnConfiguracion implements LectorDeConfiguracionDeRetenciones {
  async paraEmpresa({ cuentaId, empresaId }: Operador): Promise<ConfiguracionDeRetenciones> {
    const destino = { cuentaId, empresaId };
    const valores = new Map<string, number>();
    for (const clave of CLAVES_DE_RETENCIONES) {
      valores.set(clave, await configuracion.lector.obtener<number>(clave, destino));
    }
    return configuracionDeRetenciones((clave) => valores.get(clave)!);
  }
}
