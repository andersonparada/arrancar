import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PropuestaDeLoteDto } from '../../dto/captura.dto.js';
import type { VersionDto } from '../../dto/receta.dto.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { medidaDeUnaUnidad } from './pesos-del-lote.js';
import { enBodegaDe } from './salidas-propuestas.js';

type DeVarios = Pick<PropuestaDeLoteDto, 'ingredientes' | 'productos' | 'enBodega' | 'otrosArticulos'>;

interface Pedido {
  version: VersionDto;
  propuesta: Pick<DeVarios, 'ingredientes' | 'productos'>;
  bodegaId: string | undefined;
}

/** Lo que no está en la receta solo se puede costear con un precio de Ventas: sin él no se ofrece. */
async function otrosConPrecio(
  { consultas, mercado }: DependenciasDeOrdenes,
  operador: Operador,
  yaEstan: ReadonlySet<string>,
) {
  const otros = (await consultas.articulosConExistencia()).filter((uno) => !yaEstan.has(uno.articuloId));
  if (!otros.length) return [];
  const precios = await mercado.preciosDeVentas(
    operador,
    otros.map((uno) => uno.articuloId),
  );
  const conPrecio = new Set(precios.map((precio) => precio.articuloId));
  return otros.filter((uno) => conPrecio.has(uno.articuloId));
}

/**
 * Lo que la pantalla de un lote de varios productos necesita para el cuadre de pesos y para agregar algo que no está en
 * la receta.
 */
export async function datosDeVarios(
  dependencias: DependenciasDeOrdenes,
  operador: Operador,
  { version, propuesta, bodegaId }: Pedido,
): Promise<DeVarios> {
  const opciones = propuesta.ingredientes.flatMap((ingrediente) => ingrediente.opciones);
  const medidas = await medidaDeUnaUnidad(dependencias.inventario, operador, [...opciones, ...propuesta.productos]);
  const libras = new Map([...opciones, ...propuesta.productos].map((uno, i) => [uno, medidas[i]!.libras]));
  const unidadIds = [...opciones, ...propuesta.productos].map((uno) => uno.unidadId);
  const litros = await dependencias.consultas.litrosPorUnidad(unidadIds);
  const conPeso = <T extends (typeof opciones)[number] | DeVarios['productos'][number]>(uno: T): T => ({
    ...uno,
    librasPorUnidad: libras.get(uno) ?? null,
    litrosPorUnidad: litros.get(uno.unidadId) ?? null,
  });
  const yaEstan = new Set([...opciones, ...propuesta.productos].map((uno) => uno.articuloId));
  return {
    ingredientes: propuesta.ingredientes.map((i) => ({ ...i, opciones: i.opciones.map(conPeso) })),
    productos: propuesta.productos.map(conPeso),
    enBodega: await enBodegaDe(dependencias, operador, { version, bodegaId }),
    otrosArticulos: await otrosConPrecio(dependencias, operador, yaEstan),
  };
}
