import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { EntradasParaLigar } from '../../dto/entrada-por-facturar.dto.js';
import { entradaSegunLaVista } from '../entradas-por-facturar/apoyo.js';
import type { DependenciasDeLigas } from './dependencias.js';
import { sinLoOrdenado } from './ordenante.js';
import { exigirLigable } from './revisar-la-factura.js';

export class ConsultarEntradasParaLigar {
  constructor(private readonly dependencias: DependenciasDeLigas) {}

  /**
   * «¿De qué entrada es?»: lo que del proveedor del documento sigue sin factura, en las bodegas que el usuario ve.
   * @throws RecursoNoEncontrado, FacturaDeUnRecibo, DocumentoQueNoSeLiga.
   */
  ejecutar(operador: Operador, documentoDeCompraId: string, vista: VistaDelKardex): Promise<EntradasParaLigar> {
    const { unidadDeTrabajo, ligas, consultasPorFacturar } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { proveedorId } = exigirLigable(await ligas.documento(documentoDeCompraId));
      const vigentes = await consultasPorFacturar.listar({ proveedorId, soloPendientes: true });
      const porFacturar = vigentes.filter((entrada) => entrada.situacion === 'por_facturar');
      // Lo que se recibió de una orden se liga desde ella: aquí no se ofrece.
      const entradas = await sinLoOrdenado(this.dependencias, operador, porFacturar);
      return { documentoDeCompraId, proveedorId, entradas: entradas.map((e) => entradaSegunLaVista(e, vista)) };
    });
  }
}
