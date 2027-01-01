/**
 * Lo recibido sin factura que se le dice a Presupuestos. Los montos salen de funciones de la base, que ven todas las
 * bodegas; aquí solo se les pone el nombre del proveedor y del concepto.
 */
import { inArray, sql, eq } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LigaDeEntrega, RecibidoSinFactura } from '../../../core/contratos/presupuestos-pedido.contratos.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { saldoSinFactura } from '../../dominio/recibido-sin-factura.js';

type FilaDeEntrega = {
  movimiento_id: string;
  linea_de_origen_id: string | null;
  fecha: string;
  registrado_en: string;
  proveedor_id: string;
  concepto_id: string | null;
} & Record<'costo' | 'devuelto' | 'ligado' | 'de_baja' | 'de_baja_sin_comprar' | 'iva', string>;

type FilaDeLiga = {
  concepto_id: string;
  fecha_de_entrada: string;
  fecha_de_documento: string;
  fecha_de_liga: string;
  recibido: string;
  facturado: string;
};

async function nombresDeProveedores(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({ id: proveedores.id, nombre: terceros.nombreMostrar })
    .from(proveedores)
    .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
    .where(inArray(proveedores.id, ids));
  return new Map(filas.map((f) => [f.id, f.nombre]));
}

async function nombresDeConceptos(): Promise<Map<string, string>> {
  const filas = await transaccionEnCurso()
    .select({ id: conceptosDeGasto.id, nombre: conceptosDeGasto.nombre })
    .from(conceptosDeGasto);
  return new Map(filas.map((f) => [f.id, f.nombre]));
}

function montosDe(fila: FilaDeEntrega) {
  return saldoSinFactura({
    costo: aCentavos(fila.costo),
    devuelto: aCentavos(fila.devuelto),
    ligado: aCentavos(fila.ligado),
    deBaja: aCentavos(fila.de_baja),
    deBajaSinComprar: aCentavos(fila.de_baja_sin_comprar),
    iva: aCentavos(fila.iva),
  });
}

async function entregas(conceptos: Map<string, string>): Promise<RecibidoSinFactura['entregas']> {
  const { rows } = await transaccionEnCurso().execute<FilaDeEntrega>(sql`
    select movimiento_id, linea_de_origen_id, fecha::text as fecha, registrado_en, proveedor_id, concepto_id,
      costo::text, devuelto::text, ligado::text, de_baja::text, de_baja_sin_comprar::text, iva::text
    from inventarios.entregas_para_presupuesto()`);
  const conSaldo = rows
    .map((fila) => ({ fila, saldo: montosDe(fila) }))
    .filter(({ saldo }) => saldo.compraCentavos > 0 || saldo.porPagarCentavos > 0);
  const nombres = await nombresDeProveedores([...new Set(conSaldo.map(({ fila }) => fila.proveedor_id))]);
  return conSaldo.map(({ fila, saldo }) => ({
    movimientoId: fila.movimiento_id,
    lineaDeOrigenId: fila.linea_de_origen_id,
    fecha: fila.fecha,
    registradoEn: fila.registrado_en,
    proveedorId: fila.proveedor_id,
    proveedor: nombres.get(fila.proveedor_id) ?? 'Proveedor',
    conceptoId: fila.concepto_id,
    concepto: conceptos.get(fila.concepto_id ?? '') ?? null,
    ...saldo,
  }));
}

async function ligas(conceptos: Map<string, string>): Promise<LigaDeEntrega[]> {
  const { rows } = await transaccionEnCurso().execute<FilaDeLiga>(sql`
    select concepto_id, fecha_de_entrada::text, fecha_de_documento::text, fecha_de_liga::text, recibido::text,
      facturado::text
    from inventarios.ligas_para_presupuesto()`);
  return rows.map((fila) => ({
    conceptoId: fila.concepto_id,
    concepto: conceptos.get(fila.concepto_id) ?? '',
    fechaDeEntrada: fila.fecha_de_entrada,
    fechaDeDocumento: fila.fecha_de_documento,
    fechaDeLiga: fila.fecha_de_liga,
    recibidoCentavos: aCentavos(fila.recibido),
    facturadoCentavos: aCentavos(fila.facturado),
  }));
}

export async function recibidoParaPresupuesto(): Promise<RecibidoSinFactura> {
  const conceptos = await nombresDeConceptos();
  const { rows } = await transaccionEnCurso().execute<{ sin_precio: number; posible_repetido: boolean }>(
    sql`select sin_precio, posible_repetido from inventarios.avisos_de_entregas_para_presupuesto()`,
  );
  return {
    entregas: await entregas(conceptos),
    ligas: await ligas(conceptos),
    sinPrecio: rows[0]?.sin_precio ?? 0,
    posibleRepetido: rows[0]?.posible_repetido ?? false,
  };
}
