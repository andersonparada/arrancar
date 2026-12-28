import { and, desc, eq, gte, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltroDeVentas } from '../../aplicacion/dto/venta.dto.js';
import type { ConsultasVentas, VentaLeida } from '../../aplicacion/puertos/consultas-de-salidas.js';
import { ventas } from './ventas.tablas.js';

const columnas = {
  id: ventas.id,
  numero: ventas.numero,
  anioDeNumero: ventas.anioDeNumero,
  fecha: ventas.fecha,
  localidadId: ventas.localidadId,
  clienteId: ventas.clienteId,
  cliente: ventas.cliente,
  cabezas: ventas.cabezas,
  pesoTotalKg: ventas.pesoTotalKg,
  precioPorKg: ventas.precioPorKg,
  precioTotal: ventas.precioTotal,
  moneda: ventas.moneda,
  guiaDeMovilizacion: ventas.guiaDeMovilizacion,
  fechaDeLaGuia: ventas.fechaDeLaGuia,
  moduloDelDocumento: ventas.moduloDelDocumento,
  documentoDeVentaId: ventas.documentoDeVentaId,
  ligadaEn: ventas.ligadaEn,
  documentoAnulado: ventas.documentoAnulado,
  estado: ventas.estado,
  anuladoEn: ventas.anuladoEn,
  motivoDeAnulacion: ventas.motivoDeAnulacion,
  observaciones: ventas.observaciones,
  porLotes: sql<boolean>`exists (
    select 1 from ganaderia.bajas b where b.venta_id = ganaderia.ventas.id and b.lote_id is not null)`,
};

type Fila = Omit<VentaLeida, 'anuladoEn' | 'ligadaEn'> & { anuladoEn: Date | null; ligadaEn: Date | null };

const aDto = ({ anuladoEn, ligadaEn, ...resto }: Fila): VentaLeida => ({
  ...resto,
  anuladoEn: anuladoEn?.toISOString() ?? null,
  ligadaEn: ligadaEn?.toISOString() ?? null,
});

/** Las vigentes sin documento que valga y de un día anterior a `hoy`. */
const sinDocumentoQueValga = (hoy: string) =>
  and(
    eq(ventas.estado, 'vigente'),
    or(isNull(ventas.documentoDeVentaId), eq(ventas.documentoAnulado, true)),
    lt(ventas.fecha, hoy),
  );

const condiciones = ({ localidadId, estado, desde, hasta, clienteId, sinDocumento, hoy }: FiltroDeVentas) =>
  and(
    localidadId ? eq(ventas.localidadId, localidadId) : undefined,
    estado ? eq(ventas.estado, estado) : undefined,
    desde ? gte(ventas.fecha, desde) : undefined,
    hasta ? lte(ventas.fecha, hasta) : undefined,
    clienteId ? eq(ventas.clienteId, clienteId) : undefined,
    sinDocumento && hoy ? sinDocumentoQueValga(hoy) : undefined,
  );

/** Lee las ventas que la RLS deja ver (empresa y fincas del operador). */
export class ConsultasVentasDrizzle implements ConsultasVentas {
  async listar(filtro: FiltroDeVentas): Promise<VentaLeida[]> {
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(ventas)
      .where(condiciones(filtro))
      .orderBy(desc(ventas.fecha), desc(ventas.anioDeNumero), desc(ventas.numero))
      .limit(filtro.limite ?? 500);
    return filas.map(aDto);
  }

  async obtener(ventaId: string): Promise<VentaLeida> {
    const [fila] = await transaccionEnCurso().select(columnas).from(ventas).where(eq(ventas.id, ventaId));
    if (!fila) throw new RecursoNoEncontrado('La venta');
    return aDto(fila);
  }
}
