import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { validarProductosDeCultivo } from '../../../dominio/productos-de-cultivo.js';
import type { ProductoDeCultivoDto, SolicitudDeProductosDeCultivo } from '../../dto/producto-de-cultivo.dto.js';
import type { DependenciasDeProductos } from './productos-de-cultivo.js';

interface ProductosPorGuardar {
  cultivoId: string;
  solicitud: SolicitudDeProductosDeCultivo;
}

/** Cuánto cambió lo que mueve el costo de la cosecha: el papel, el precio, el destino o lo que cuenta en la producción. */
function llaveDeCambio(
  productos: readonly ProductoDeCultivoDto[] | SolicitudDeProductosDeCultivo['productos'],
): string {
  return JSON.stringify(
    productos
      .map(({ articuloId, destinoId, papel, precioDeReferencia, cuentaEnProduccion, mermaNormalPct }) => ({
        articuloId,
        destinoId,
        papel,
        precioDeReferencia,
        cuentaEnProduccion,
        mermaNormalPct,
      }))
      .sort((a, b) => `${a.articuloId}${a.destinoId}`.localeCompare(`${b.articuloId}${b.destinoId}`)),
  );
}

export class GuardarProductosDeCultivo {
  constructor(private readonly dependencias: DependenciasDeProductos) {}

  /**
   * Reemplaza la lista de productos del cultivo. Si ya había productos y cambió el papel o el precio, queda
   * constancia con el antes y el después, porque eso mueve el costo de la cosecha (§5.3).
   * @throws RecursoNoEncontrado si el cultivo, un artículo o un destino no existen o no son de la empresa.
   * @throws ProductoDeCultivoInvalido u otro error de datos si la lista no cumple las reglas.
   */
  ejecutar(operador: Operador, { cultivoId, solicitud }: ProductosPorGuardar): Promise<ProductoDeCultivoDto[]> {
    const { unidadDeTrabajo, repositorio, consultas, catalogo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anteriores = await consultas.listar(cultivoId);
      const articulos = await catalogo.articulos(solicitud.productos.map((producto) => producto.articuloId));
      await catalogo.exigirDestinos(solicitud.productos.flatMap(({ destinoId }) => (destinoId ? [destinoId] : [])));
      const productos = validarProductosDeCultivo(
        solicitud.productos,
        new Map(articulos.map((a) => [a.id, a])),
        new Set(anteriores.map(({ articuloId }) => articuloId)),
      );
      await repositorio.reemplazar(cultivoId, operador.empresaId, productos);
      const actuales = await consultas.listar(cultivoId);
      await this.auditarSiCambio(cultivoId, anteriores, actuales);
      return actuales;
    });
  }

  private async auditarSiCambio(
    cultivoId: string,
    anteriores: ProductoDeCultivoDto[],
    actuales: ProductoDeCultivoDto[],
  ): Promise<void> {
    if (anteriores.length === 0 || llaveDeCambio(anteriores) === llaveDeCambio(actuales)) return;
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.cultivos',
      registroId: cultivoId,
      accion: 'corregir',
      anterior: { productosAntes: anteriores, productosDespues: actuales },
    });
  }
}
