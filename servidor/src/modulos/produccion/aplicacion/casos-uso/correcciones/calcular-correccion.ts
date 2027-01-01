import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { aCantidad, aCostoUnitario, deCantidad } from '../../../dominio/decimales.js';
import { CorreccionMalEscrita, LoteNoSePuedeCorregir } from '../../../dominio/errores-de-correccion.js';
import { exigirQueNoSalgaMas } from '../../../dominio/aprovechamiento.js';
import { repartirCorreccion, type ProductoCorregido } from '../../../dominio/reparto-de-correccion.js';
import { pesosDeLaFicha } from '../ordenes/pesos-del-lote.js';
import type { LoteCorregible, ProductoDelLoteCorregible } from '../../puertos/repositorio-de-correcciones.js';
import type { DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';

export interface LineaCalculada extends ProductoCorregido {
  producto: ProductoDelLoteCorregible;
  /** Lo bueno que de verdad salió, en la unidad en que se anotó. */
  buenaNueva: string;
}

/** Cambia su cantidad o su costo (con la misma cantidad, la parte es la diferencia de costos). */
export const cambiaAlgo = (linea: LineaCalculada) => linea.diferencia !== 0n || linea.parte !== 0;

/** @throws CorreccionMalEscrita si algo pedido no es del lote, se repite o no queda mayor que cero. */
function cantidadesPedidas(lote: LoteCorregible, pedidas: readonly { articuloId: string; cantidadCorrecta: string }[]) {
  const porArticulo = new Map(pedidas.map((p) => [p.articuloId, p.cantidadCorrecta]));
  const delLote = new Set(lote.productos.map((p) => p.articuloId));
  if (porArticulo.size !== pedidas.length || pedidas.some((p) => !delLote.has(p.articuloId))) {
    throw new CorreccionMalEscrita('Hay un producto repetido o que no es de este lote.');
  }
  if (pedidas.some((p) => aCantidad(p.cantidadCorrecta) <= 0n)) {
    throw new CorreccionMalEscrita('La cantidad correcta debe ser mayor que cero.');
  }
  return porArticulo;
}

const sumar = (a: string, b: string) => deCantidad(aCantidad(a) + aCantidad(b));

/** Lo que quedaría al corregir el lote con esas cantidades: mismo costo total, repartido con los pesos correctos. */
export class CalculadoraDeCorrecciones {
  constructor(private readonly dependencias: DependenciasDeCorrecciones) {}

  /** @throws CorreccionMalEscrita, LoteNoSePuedeCorregir, LoteMalEscrito. */
  async calcular(
    operador: Operador,
    lote: LoteCorregible,
    pedidas: readonly { articuloId: string; cantidadCorrecta: string }[],
  ): Promise<LineaCalculada[]> {
    if (lote.estado !== 'terminada' || !lote.documentoDeEntradaId || !lote.productos.length) {
      throw new LoteNoSePuedeCorregir('Este lote está anulado o no dio nada que corregir.');
    }
    const cantidades = cantidadesPedidas(lote, pedidas);
    const nuevas = lote.productos.map((p) => cantidades.get(p.articuloId) ?? p.buena);
    const bases = await this.enBase(operador, lote.productos, nuevas);
    const vigentes = lote.productos.map((p) => p.buena);
    const anteriores = await this.enBase(operador, lote.productos, vigentes);
    await this.exigirPesosPosibles(operador, lote.ordenId, bases);
    const repartidos = repartirCorreccion(
      lote.productos.map((p, i) => ({
        ...{ articuloId: p.articuloId, nombre: p.nombre, clase: p.clase },
        ...{ precio: p.precio === null ? null : aCostoUnitario(p.precio), costo: aCentavos(p.costo) },
        ...{ valor: p.valor === null ? null : aCentavos(p.valor), base: anteriores[i]!, baseNueva: bases[i]! },
      })),
    );
    return repartidos.map((r, i) => ({ ...r, producto: lote.productos[i]!, buenaNueva: nuevas[i]! }));
  }

  /** Buena y dañada, en la unidad base: es lo que entró a la bodega. */
  private async enBase(operador: Operador, productos: readonly ProductoDelLoteCorregible[], buenas: string[]) {
    const renglones = productos.map(({ articuloId, unidadId, danada }, i) => ({
      ...{ articuloId, unidadId, cantidad: sumar(buenas[i]!, danada) },
    }));
    const medidos = await this.dependencias.inventario.medir(operador, renglones, true);
    return medidos.map((medido) => aCantidad(medido.cantidadBase));
  }

  /** Si todo se pesa, no puede salir más de lo que entró. */
  private async exigirPesosPosibles(operador: Operador, ordenId: string, bases: readonly bigint[]) {
    const orden = await this.dependencias.ordenes.obtener(ordenId);
    if (!orden) return;
    const articulos = await this.dependencias.correcciones.lote(ordenId);
    const posicion = new Map(articulos!.productos.map((p, i) => [p.articuloId, i]));
    const productos = orden.productos.map((p) => ({
      ...p,
      cantidadEnBase: deCantidad(bases[posicion.get(p.articuloId)!]!),
    }));
    const pesos = await pesosDeLaFicha(this.dependencias.inventario, operador, { ...orden, productos });
    if (pesos) exigirQueNoSalgaMas({ entrada: aCantidad(pesos.entraron), salida: aCantidad(pesos.salieron) });
  }
}
