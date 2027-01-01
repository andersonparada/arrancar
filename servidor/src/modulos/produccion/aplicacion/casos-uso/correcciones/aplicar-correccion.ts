import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDePesoCorregido } from '../../../../core/contratos/produccion-correcciones.contratos.js';
import type { PedidoDeAprobacion } from '../../dto/correccion.dto.js';
import type { InventarioParaCorrecciones } from '../../puertos/entorno-de-correcciones.js';
import type { CorreccionGuardada, LoteCorregible, RenglonAplicado } from '../../puertos/repositorio-de-correcciones.js';
import type { LineaCalculada } from './calcular-correccion.js';
import { deCantidadConSigno } from './pedir-correccion.js';
import type { Revision } from './revisar-correccion.js';

export interface Aplicada {
  correccion: CorreccionGuardada;
  lote: LoteCorregible;
  revision: Revision;
  pedido: PedidoDeAprobacion;
  marcas: { aprobadaPorElDueno: boolean; autoaprobada: boolean; boletaEraObligatoria: boolean };
}

const cambiaAlgo = (linea: LineaCalculada) => linea.diferencia !== 0n || linea.parte !== 0;

/** El documento único del kardex: las cantidades a costo fijo y el valor que hace que el total no cambie. */
export function aplicarEnInventarios(
  inventario: InventarioParaCorrecciones,
  operador: Operador,
  { correccion, lote, revision }: Aplicada,
) {
  return inventario.corregir(operador, {
    origen: { modulo: 'produccion', documentoId: correccion.id },
    ...{ loteDeOrigenId: lote.ordenId, documentoDeEntradaId: lote.documentoDeEntradaId! },
    ...{ bodegaId: lote.bodegaDeProductoId, fecha: revision.fecha },
    observaciones: `Corrección de peso del lote n.º ${lote.numero}`,
    renglones: revision.lineas.filter(cambiaAlgo).map((l) => ({
      ...{ movimientoDeEntradaId: l.producto.movimientoId, diferencia: Number(l.diferencia) },
      ...{ costoDeLaCantidadCentavos: l.costoDeLaCantidad, parteCentavos: l.parte },
    })),
  });
}

export function renglonesAplicados(
  lineas: readonly LineaCalculada[],
  movimientos: readonly { movimientoDeEntradaId: string; movimientoId: string }[],
  dinero: (centavos: number) => string,
): RenglonAplicado[] {
  const porEntrada = new Map(movimientos.map((m) => [m.movimientoDeEntradaId, m.movimientoId]));
  return lineas.map((l) => ({
    ...{ productoDeOrdenId: l.producto.productoDeOrdenId, cantidadAnterior: l.producto.buena },
    diferenciaEnBase: deCantidadConSigno(l.diferencia),
    valorDeRepartoAnterior: l.valor === null ? null : dinero(l.valor),
    valorDeRepartoNuevo: l.valorNuevo === null ? null : dinero(l.valorNuevo),
    ...{ costoAnterior: dinero(l.costo), costoNuevo: dinero(l.costoNuevo) },
    costoDeLaCantidad: dinero(l.costoDeLaCantidad),
    movimientoId: porEntrada.get(l.producto.movimientoId) ?? null,
  }));
}

type Respuesta = Awaited<ReturnType<typeof aplicarEnInventarios>>;

/** Cada entrada con su reparto y el costo fijo de lo que entró o salió de ella. */
export function datosDelEvento(
  operador: Operador,
  { correccion, lote, revision }: Aplicada,
  { documentoId: documentoDeInventarioId, movimientos: _movimientos, repartos, ...politica }: Respuesta,
): DatosDePesoCorregido {
  const costos = new Map(revision.lineas.map((l) => [l.producto.movimientoId, l.costoDeLaCantidad]));
  return {
    ...{ empresaId: operador.empresaId, correccionId: correccion.id, ordenId: lote.ordenId },
    ...{ numero: lote.numero, fecha: revision.fecha, documentoDeInventarioId, ...politica },
    entradas: repartos.map((reparto) => ({
      ...reparto,
      costoDeLaCantidadCentavos: costos.get(reparto.movimientoDeEntradaId) ?? 0,
    })),
  };
}
