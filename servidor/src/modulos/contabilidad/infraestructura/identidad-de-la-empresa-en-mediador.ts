import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/empresas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { IdentidadDeLaEmpresa } from '../aplicacion/puertos/puertos-de-impresion.js';

/** El nombre y el NIT de la empresa que encabezan las hojas (orden `empresas.obtener_datos_de_empresa`). */
export class IdentidadDeLaEmpresaEnMediador implements IdentidadDeLaEmpresa {
  async datos(operador: Operador): Promise<{ nombre: string; nit: string | null }> {
    const { nombre, nit } = await mediador.enviar(operador, 'empresas.obtener_datos_de_empresa', {
      empresaId: operador.empresaId,
    });
    return { nombre, nit };
  }
}
