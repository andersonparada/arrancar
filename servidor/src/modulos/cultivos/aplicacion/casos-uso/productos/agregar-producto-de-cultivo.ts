import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeProducto } from '../../../dominio/productos-de-cultivo.js';
import type { ProductoDeCultivoDto, SolicitudDeProductoConCultivo } from '../../dto/producto-de-cultivo.dto.js';
import type { GuardarProductosDeCultivo } from './guardar-productos-de-cultivo.js';

const sinNombres = ({
  articuloId,
  destinoId,
  papel,
  precioDeReferencia,
  costosDeVentaEstimados,
  cuentaEnProduccion,
  mermaNormalPct,
}: DatosDeProducto): DatosDeProducto => ({
  articuloId,
  destinoId,
  papel,
  precioDeReferencia,
  costosDeVentaEstimados,
  cuentaEnProduccion,
  mermaNormalPct,
});

/**
 * Suma un producto a los que el cultivo ya tiene (una fila del Excel). Usa las mismas reglas que guardar la lista
 * completa; por eso, en el Excel, el producto principal de cada destino va antes que sus coproductos.
 */
export class AgregarProductoDeCultivo {
  constructor(
    private readonly guardar: GuardarProductosDeCultivo,
    private readonly listar: (operador: Operador, cultivoId: string) => Promise<ProductoDeCultivoDto[]>,
  ) {}

  /** @throws las mismas que `GuardarProductosDeCultivo`. */
  async ejecutar(operador: Operador, { cultivoId, ...producto }: SolicitudDeProductoConCultivo) {
    const existentes = await this.listar(operador, cultivoId);
    return this.guardar.ejecutar(operador, {
      cultivoId,
      solicitud: { productos: [...existentes.map(sinNombres), producto] },
    });
  }
}
