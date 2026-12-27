import { eq, inArray, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { OrigenDeVentaDelCobro } from '../../aplicacion/puertos/puertos-de-cobros.js';
import type { OrigenDeDocumento } from '../../dominio/documento-por-cobrar.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobros } from './cobros.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { ventas } from './ventas.tablas.js';

const CLASE_POR_ORIGEN: Partial<Record<OrigenDeDocumento, 'formal' | 'control'>> = {
  libro_de_ventas: 'formal',
  venta_de_control: 'control',
  devolucion_de_venta: 'control',
};

const NOMBRE_DEL_VENDEDOR = sql<string | null>`nullif(trim(${usuarios.nombres} || ' ' || ${usuarios.apellidos}), '')`;

/** Lo abonado por cada cobro, también lo que ya se quitó: un recibo anulado sigue diciendo quién vendió. */
const aplicacionesDe = (cobroIds: string[]) =>
  transaccionEnCurso()
    .select({
      cobroId: aplicacionesDeCobros.cobroId,
      vigente: aplicacionesDeCobros.vigente,
      monto: aplicacionesDeCobros.monto,
      origen: documentosDeCartera.origen,
      vendedor: NOMBRE_DEL_VENDEDOR,
    })
    .from(aplicacionesDeCobros)
    .innerJoin(documentosDeCartera, eq(documentosDeCartera.id, aplicacionesDeCobros.cargoId))
    // El cargo de una factura nace en el Libro de ventas sin su venta: es la venta la que lo apunta.
    .leftJoin(ventas, or(eq(ventas.id, documentosDeCartera.ventaId), eq(ventas.cargoId, documentosDeCartera.id)))
    .leftJoin(usuarios, eq(usuarios.id, ventas.vendidaPor))
    .where(inArray(aplicacionesDeCobros.cobroId, cobroIds));

/** La clase del recibo y quién hizo la venta de la que nació (anticipos sin aplicar). */
const recibosDe = (cobroIds: string[]) =>
  transaccionEnCurso()
    .select({ cobroId: cobros.id, claseDeRecibo: cobros.claseDeRecibo, vendedor: NOMBRE_DEL_VENDEDOR })
    .from(cobros)
    .leftJoin(ventas, eq(ventas.id, cobros.ventaId))
    .leftJoin(usuarios, eq(usuarios.id, ventas.vendidaPor))
    .where(inArray(cobros.id, cobroIds));

type Aplicacion = Awaited<ReturnType<typeof aplicacionesDe>>[number];
type Recibo = Awaited<ReturnType<typeof recibosDe>>[number];

const aplicadoA = (clase: 'formal' | 'control', aplicaciones: readonly Aplicacion[]) =>
  aplicaciones
    .filter(({ origen }) => CLASE_POR_ORIGEN[origen] === clase)
    .reduce((suma, { monto }) => suma + aCentavos(monto), 0);

/** Manda lo vigente; sin nada vigente (anulado o quitado), lo que hubo y, de respaldo, el recibo. */
function origenDe(recibo: Recibo, aplicaciones: readonly Aplicacion[]): OrigenDeVentaDelCobro {
  const vigentes = aplicaciones.filter(({ vigente }) => vigente);
  const filas = vigentes.length > 0 ? vigentes : aplicaciones;
  const vendedores = [...filas, recibo].flatMap(({ vendedor }) => (vendedor ? [vendedor] : []));
  const clases = vigentes.flatMap(({ origen }) => CLASE_POR_ORIGEN[origen] ?? []);
  const claseDelRecibo = recibo.claseDeRecibo === 'pago_de_control' ? 'control' : 'formal';
  return {
    vendedores: [...new Set(vendedores)],
    clases: clases.length > 0 ? [...new Set(clases)] : [claseDelRecibo],
    aplicadoCentavos: { formal: aplicadoA('formal', vigentes), control: aplicadoA('control', vigentes) },
    claseDelRecibo,
  };
}

/** Por cobro: quién vendió (la venta que dejó el cargo) y si lo abonado fue formal (Libro de ventas) o de control. */
export async function origenDeVentaDeLosCobros(
  cobroIds: readonly string[],
): Promise<Map<string, OrigenDeVentaDelCobro>> {
  if (cobroIds.length === 0) return new Map();
  const aplicaciones = await aplicacionesDe([...cobroIds]);
  const recibos = await recibosDe([...cobroIds]);
  return new Map(
    recibos.map((recibo) => {
      const suyas = aplicaciones.filter(({ cobroId }) => cobroId === recibo.cobroId);
      return [recibo.cobroId, origenDe(recibo, suyas)];
    }),
  );
}
