import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/empresas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { EmpresaParaImprimir } from '../aplicacion/dto/impresion.dto.js';
import type { IdentidadDeLaEmpresa } from '../aplicacion/puertos/puertos-de-impresion.js';

/** El nombre y el NIT que encabezan los recibos (orden `empresas.obtener_datos_de_empresa`): la razón social si la hay. */
export class IdentidadDeLaEmpresaEnMediador implements IdentidadDeLaEmpresa {
  async datos(operador: Operador): Promise<EmpresaParaImprimir> {
    const datos = await mediador.enviar(operador, 'empresas.obtener_datos_de_empresa', {
      empresaId: operador.empresaId,
    });
    return { nombre: datos.razonSocial ?? datos.nombre, nit: datos.nit };
  }
}
