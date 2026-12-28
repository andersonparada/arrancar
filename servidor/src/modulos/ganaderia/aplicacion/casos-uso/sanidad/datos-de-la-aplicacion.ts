import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DatosDeAplicacion } from '../../../dominio/aplicacion-sanitaria.js';
import type { Especie } from '../../../dominio/especies.js';
import type { ProductoSanitario } from '../../../dominio/producto-sanitario.js';
import { exigirDiasDeRetiro } from '../../../dominio/reglas-de-la-aplicacion.js';
import { diasDeLecheDeLaEspecie, retirosDeLaAplicacion } from '../../../dominio/retiro.js';
import type { SolicitudDeAplicacion } from '../../dto/aplicacion-sanitaria.dto.js';
import type { RepositorioProductosSanitarios } from '../../puertos/repositorio-productos-sanitarios.js';

/** @throws RecursoNoEncontrado si el producto no existe. */
export async function productoExistente(
  productos: RepositorioProductosSanitarios,
  productoId: string,
): Promise<ProductoSanitario> {
  const producto = await productos.buscar(Identificador.desde(productoId));
  if (!producto) throw new RecursoNoEncontrado('El producto sanitario');
  return producto;
}

type Pedida = Omit<SolicitudDeAplicacion, 'animalId'>;

/**
 * Lo que se guarda de una aplicación: los retiros salen de los días que dio quien aplica o, si no dio, de los del
 * producto. En una especie que no se ordeña no queda retiro de leche.
 * @throws AplicacionInvalida si los días no sirven.
 */
export function datosDeLaAplicacion(
  solicitud: Pedida,
  producto: ProductoSanitario,
  especie: Especie,
): DatosDeAplicacion {
  const { fecha, productoId, motivo, dosis, unidadDeDosis, via, aplicadoPor, jornadaId, claveDeCaptura } = solicitud;
  const delProducto = producto.instantanea();
  const dias = {
    leche: diasDeLecheDeLaEspecie(especie, solicitud.diasDeRetiroDeLeche ?? delProducto.diasDeRetiroDeLeche),
    carne: solicitud.diasDeRetiroDeCarne ?? delProducto.diasDeRetiroDeCarne,
    // El catálogo no trae días de huevo: solo valen los de la etiqueta, y nunca se propone 0.
    huevos: especie === 'ave' ? (solicitud.diasDeRetiroDeHuevos ?? null) : null,
  };
  exigirDiasDeRetiro(dias);
  const datos = { fecha, productoId, motivo, dosis, unidadDeDosis, via, aplicadoPor, jornadaId, claveDeCaptura };
  return { ...datos, diasDeRetiroDeHuevos: dias.huevos, ...retirosDeLaAplicacion(fecha, dias) };
}
