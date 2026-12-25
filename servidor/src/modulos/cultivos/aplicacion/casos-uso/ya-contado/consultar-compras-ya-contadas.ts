import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import type { CompraYaContadaDto, FiltrosDeComprasYaContadas } from '../../dto/compra-ya-contada.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import type { DependenciasDeYaContado } from './dependencias-de-ya-contado.js';

type Entrada = { filtros: FiltrosDeComprasYaContadas; vista: VistaDeAsignaciones };

export class ListarComprasYaContadas {
  constructor(private readonly dependencias: DependenciasDeYaContado) {}

  /**
   * Las compras marcadas como ya contadas, con quién y cuándo. El documento y el proveedor van nulos para quien no puede
   * ver el Libro de compras.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   */
  ejecutar(operador: Operador, { filtros, vista }: Entrada): Promise<CompraYaContadaDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(vista);
      const marcas = await this.dependencias.consultas.listar(filtros);
      if (vista.libro === 'permitido') return marcas;
      return marcas.map((marca) => ({ ...marca, documentoDeCompraId: null, documento: null, proveedorNombre: null }));
    });
  }
}
