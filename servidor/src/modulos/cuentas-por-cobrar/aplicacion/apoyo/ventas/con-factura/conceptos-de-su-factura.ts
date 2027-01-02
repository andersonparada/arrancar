import type { Auditoria } from '../../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import {
  conceptoPropuesto,
  conceptosInactivosDeLaVenta,
  conElConceptoElegido,
  productosSinConcepto,
  type ConceptoDeIngresoPermitido,
  type ConceptoElegido,
  type ConceptoInactivoDeLaVenta,
  type LineaPorFacturar,
  type ProductoSinConcepto,
} from '../../../../dominio/conceptos-de-la-factura.js';
import type { ProductoPorElegirDto } from '../../../dto/conceptos-de-su-factura.dto.js';
import type {
  CuentasDeIngresoDeLaVenta,
  LecturasDeConceptosDeLaFactura,
} from '../../../puertos/puertos-de-conceptos-de-la-factura.js';
import { RECURSO_DE_VENTAS } from '../dependencias-de-ventas.js';

interface Dependencias {
  lecturas: LecturasDeConceptosDeLaFactura;
  cuentas: CuentasDeIngresoDeLaVenta;
  auditoria: Auditoria;
}

interface DatosParaProponer {
  permitidos: ConceptoDeIngresoPermitido[];
  deHoy: Map<string, string>;
  anteriores: string[];
  otraCuenta: Set<string>;
}

function porElegir(producto: ProductoSinConcepto, datos: DatosParaProponer): ProductoPorElegirDto {
  const { permitidos, anteriores, otraCuenta } = datos;
  const delProducto = datos.deHoy.get(producto.productoId);
  const propuestoId = conceptoPropuesto(producto.tipo, { permitidos, anteriores, delProducto });
  const conceptos = permitidos
    .filter(({ tipo }) => tipo === producto.tipo)
    .map(({ id, nombre }) => ({ id, nombre, otraCuenta: otraCuenta.has(id) }));
  return { ...producto, propuestoId, esElDeHoy: propuestoId !== null && propuestoId === delProducto, conceptos };
}

/** Lo que la venta no dice: qué se pide al abrir «Registrar su factura» y qué queda al guardar (VISTA-96-C). */
export class ConceptosDeSuFactura {
  constructor(private readonly dependencias: Dependencias) {}

  async porElegir(operador: Operador, ventaId: string): Promise<ProductoPorElegirDto[]> {
    const { lecturas, cuentas } = this.dependencias;
    const lineas = await lecturas.lineasDeLaVenta(ventaId);
    const productos = productosSinConcepto(lineas);
    if (productos.length === 0) return [];
    const permitidos = await lecturas.conceptosDeIngreso();
    const ids = permitidos.map(({ id }) => id);
    const datos = {
      permitidos,
      deHoy: await lecturas.conceptosDeHoy(productos.map(({ productoId }) => productoId)),
      anteriores: await this.anteriores(ventaId, lineas),
      otraCuenta: await cuentas.conOtraCuenta(operador, ventaId, ids),
    };
    return productos.map((producto) => porElegir(producto, datos));
  }

  /** Los conceptos de la venta que hoy están inactivos, para avisarlo al abrir (VISTA-96-D). */
  async inactivos(ventaId: string): Promise<ConceptoInactivoDeLaVenta[]> {
    const { lecturas } = this.dependencias;
    const lineas = await lecturas.lineasDeLaVenta(ventaId);
    const ids = lineas.flatMap(({ conceptoDeIngresoId }) => (conceptoDeIngresoId ? [conceptoDeIngresoId] : []));
    return conceptosInactivosDeLaVenta(lineas, await lecturas.conceptosInactivos([...new Set(ids)]));
  }

  /**
   * Las líneas con las que se arma la factura; deja en la auditoría lo que se eligió.
   * @throws FaltaElConceptoDeIngreso
   */
  async lineasDe(ventaId: string, elegidos: readonly ConceptoElegido[], factura: string): Promise<LineaPorFacturar[]> {
    const { lecturas, auditoria } = this.dependencias;
    const lineas = await lecturas.lineasDeLaVenta(ventaId);
    const productos = productosSinConcepto(lineas);
    if (productos.length === 0) return lineas;
    const resueltas = conElConceptoElegido(lineas, elegidos, await lecturas.conceptosDeIngreso());
    const pedidos = new Set(productos.map(({ productoId }) => productoId));
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_VENTAS, registroId: ventaId, accion: 'confirmar' },
      anterior: { factura, conceptosElegidos: elegidos.filter(({ productoId }) => pedidos.has(productoId)) },
    });
    return resueltas;
  }

  /** Los de la factura anterior que no son de otra línea que ya decía el suyo. */
  private async anteriores(ventaId: string, lineas: readonly LineaPorFacturar[]): Promise<string[]> {
    const dichos = new Set(lineas.map((linea) => linea.conceptoDeIngresoId));
    const anteriores = await this.dependencias.lecturas.deLaFacturaAnterior(ventaId);
    return [...new Set(anteriores.map(({ id }) => id))].filter((id) => !dichos.has(id));
  }
}
