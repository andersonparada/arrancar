/** Sembrado de las pruebas de la cabida: un movimiento de cada tipo sobre un cargo del escenario. */
import { sql } from 'drizzle-orm';
import type { AnyPgTable } from 'drizzle-orm/pg-core';
import { bd } from '../../../core/base-datos/conexion.js';
import { bdPropietario } from '../../../core/base-datos/sembrado-de-prueba.soporte.js';
import {
  transaccionEnCurso,
  UnidadDeTrabajoPostgres,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import { castigos, recuperaciones } from './castigos.tablas.js';
import { armarEscenario, contextoDe, type Escenario } from './escenario.soporte.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

export const unidad = new UnidadDeTrabajoPostgres(bd);
/** El escenario de la corrida; lo llena `armar`. */
export let e: Escenario;
let numeroDeCastigo = 100;

export async function armar(): Promise<void> {
  e = await armarEscenario('cabidademovimientos');
}

export const enLaEmpresa = <T>(trabajo: () => Promise<T>) => unidad.ejecutar(contextoDe(e, e.usuarioA), trabajo);
export const meter = (tabla: AnyPgTable, valores: object | object[]) =>
  enLaEmpresa(async () => {
    const filas = await transaccionEnCurso()
      .insert(tabla)
      .values(valores as never)
      .returning();
    return filas as { id: string }[];
  });
const marca = (dia: string) => new Date(`${dia}T18:00:00Z`);
const anulado = (dia: string) => ({
  ...{ estado: 'anulado' as const, anuladoEn: marca(dia) },
  ...{ anuladoPor: e.usuarioA, motivoDeAnulacion: 'Prueba' },
});

export async function cargo(fechaEmision = '2026-01-05'): Promise<string> {
  const valores = documentoDeCartera(e, { fechaEmision, total: '1000.00', saldoAlInicio: '1000.00' });
  return (await insertarDocumento(e, valores))[0]!.id;
}

const comun = (cargoId: string, monto: string, fecha: string) => ({
  ...{ empresaId: e.empresaId, clienteId: e.clienteId, cargoId, monto, fecha },
});

interface Baja {
  cobro?: Record<string, unknown>;
  /** El día en que se desactivó la aplicación; sin él, sigue vigente. */
  desactivada?: string;
}

export async function cobrar(cargoId: string, [monto, fecha]: [string, string], { cobro, desactivada }: Baja = {}) {
  const [creado] = await insertarCobro(e, cobroDeCartera(e, { fecha, monto, ...cobro }));
  const baja = desactivada ? { vigente: false, actualizadoEn: marca(desactivada) } : {};
  await meter(aplicacionesDeCobros, { ...comun(cargoId, monto, fecha), cobroId: creado!.id, ...baja });
  return creado!.id;
}

export const cobroAnulado = (fecha: string) => ({
  ...{ estado: 'anulado', fechaDeAnulacion: fecha, anuladoEn: marca('2026-06-01') },
  ...{ anuladoPor: e.usuarioA, motivoDeAnulacion: 'Prueba' },
});
export const chequeRechazado = (fecha: string) => ({
  ...{ estado: 'rechazado', fechaDeRechazo: fecha, rechazadoEn: marca('2026-06-01') },
  ...{ rechazadoPor: e.usuarioA, motivoDeRechazo: 'Sin fondos' },
});

export async function aplicarNota(cargoId: string, [monto, fecha]: [string, string], quitada?: string) {
  const valores = documentoDeCartera(e, {
    ...{ clase: 'abono', tipo: 'nota_de_credito', vencimiento: null, fechaEmision: fecha },
    ...{ total: monto, saldoAlInicio: null },
  });
  const [abono] = await insertarDocumento(e, valores);
  const baja = quitada ? { vigente: false, actualizadoEn: marca(quitada) } : {};
  await meter(aplicacionesDeAbonos, { ...comun(cargoId, monto, fecha), abonoId: abono!.id, ...baja });
}

/**
 * La retención recibida a la que apunta la aplicada. Es de liquidación de tarjeta porque ese origen no pide documento
 * ni datos de saldo inicial.
 */
async function retencionRecibida(monto: string): Promise<string> {
  const { rows } = await bdPropietario.execute<{ id: string }>(sql`
    insert into libro_de_ventas.retenciones_recibidas
      (empresa_id, cuenta_id, cliente_id, regla, impuesto, origen, base, monto_propuesto, monto, monto_antes_de_notas,
       periodo_de_aplicacion)
    select id, cuenta_id, ${e.clienteId}, 'iva_tarjeta', 'iva', 'liquidacion_de_tarjeta', 1000, ${monto}::numeric,
      ${monto}::numeric, ${monto}::numeric, date '2026-01-01'
    from core.empresas where id = ${e.empresaId} returning id`);
  return rows[0]!.id;
}

export async function retener(cargoId: string, [monto, fecha]: [string, string], anuladaEl?: string) {
  const cobro = anuladaEl ? cobroAnulado(anuladaEl) : {};
  const [creado] = await insertarCobro(e, cobroDeCartera(e, { fecha, monto, ...cobro }));
  const baja = anuladaEl ? { vigente: false, actualizadoEn: marca('2026-06-01') } : {};
  const retencionRecibidaId = await retencionRecibida(monto);
  const retencion = { ...comun(cargoId, monto, fecha), fecha: undefined, retencionRecibidaId };
  await meter(retencionesAplicadas, { ...retencion, cobroId: creado!.id, ...baja });
}

export const ajustar = (cargoId: string, [monto, fecha]: [string, string], anuladoEl?: string) =>
  meter(ajustesDeSaldo, {
    ...{ empresaId: e.empresaId, clienteId: e.clienteId, documentoId: cargoId, monto, fecha },
    ...{ causa: 'baja_de_abono', motivo: 'Prueba' },
    ...(anuladoEl ? anulado(anuladoEl) : {}),
  });

/**
 * Un cheque del 10 de enero que en este cargo solo lleva una retención y una diferencia perdonada, dado de baja con
 * fecha 20 de enero y registrado el 1 de marzo.
 */
export async function perdonarAlCobrar(cargoId: string, cobro: Record<string, unknown>): Promise<void> {
  const [creado] = await insertarCobro(e, cobroDeCartera(e, { fecha: '2026-01-10', monto: '100.00', ...cobro }));
  const retencion = { ...comun(cargoId, '100.00', '2026-01-10'), fecha: undefined };
  const baja = { vigente: false, actualizadoEn: marca('2026-03-01') };
  const retencionRecibidaId = await retencionRecibida('100.00');
  await meter(retencionesAplicadas, { ...retencion, ...baja, retencionRecibidaId, cobroId: creado!.id });
  await meter(ajustesDeSaldo, {
    ...{ empresaId: e.empresaId, clienteId: e.clienteId, documentoId: cargoId, cobroId: creado!.id },
    ...{ monto: '0.50', fecha: '2026-01-10', causa: 'diferencia_menor', motivo: 'Prueba' },
    ...anulado('2026-03-01'),
  });
}

export async function castigar(cargoId: string, [monto, fecha]: [string, string], anuladoEl?: string): Promise<string> {
  const [castigo] = await meter(castigos, {
    ...{ ...comun(cargoId, monto, fecha), numero: (numeroDeCastigo += 1), anioDeNumero: 0 },
    ...{ causa: 'otra', motivo: 'm', respaldo: 'r', regimenIsrDeLaEmpresa: 'utilidades' },
    ...(anuladoEl ? anulado(anuladoEl) : {}),
  });
  return castigo!.id;
}

export const recuperar = (castigoId: string, [monto, fecha]: [string, string], anuladaEl?: string) =>
  meter(recuperaciones, {
    ...{ empresaId: e.empresaId, castigoId, fecha, monto, motivo: 'Pagó' },
    ...(anuladaEl ? anulado(anuladaEl) : {}),
  });
