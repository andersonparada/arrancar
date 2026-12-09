import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { OrigenDeVentaDelCobro } from '../../aplicacion/puertos/puertos-de-cobros.js';
import type { OrigenDeDocumento } from '../../dominio/documento-por-cobrar.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { ventas } from './ventas.tablas.js';

const CLASE_POR_ORIGEN: Partial<Record<OrigenDeDocumento, 'formal' | 'control'>> = {
  libro_de_ventas: 'formal',
  venta_de_control: 'control',
};

function sumar(lista: string[], valor: string | null | undefined): void {
  if (valor && !lista.includes(valor)) lista.push(valor);
}

/** Por cobro: quién vendió (la venta de control) y si lo abonado fue formal (Libro de ventas) o de control. */
export async function origenDeVentaDeLosCobros(
  cobroIds: readonly string[],
): Promise<Map<string, OrigenDeVentaDelCobro>> {
  const origenes = new Map<string, OrigenDeVentaDelCobro>();
  if (cobroIds.length === 0) return origenes;
  const filas = await transaccionEnCurso()
    .select({
      cobroId: aplicacionesDeCobros.cobroId,
      origen: documentosDeCartera.origen,
      vendedor: sql<string | null>`nullif(trim(${usuarios.nombres} || ' ' || ${usuarios.apellidos}), '')`,
    })
    .from(aplicacionesDeCobros)
    .innerJoin(documentosDeCartera, eq(documentosDeCartera.id, aplicacionesDeCobros.cargoId))
    .leftJoin(ventas, eq(ventas.id, documentosDeCartera.ventaId))
    .leftJoin(usuarios, eq(usuarios.id, ventas.vendidaPor))
    .where(and(inArray(aplicacionesDeCobros.cobroId, [...cobroIds]), eq(aplicacionesDeCobros.vigente, true)));
  for (const { cobroId, origen, vendedor } of filas) {
    const actual = origenes.get(cobroId) ?? { vendedores: [], clases: [] };
    sumar(actual.vendedores, vendedor);
    const clase = CLASE_POR_ORIGEN[origen];
    if (clase && !actual.clases.includes(clase)) actual.clases.push(clase);
    origenes.set(cobroId, actual);
  }
  return origenes;
}
