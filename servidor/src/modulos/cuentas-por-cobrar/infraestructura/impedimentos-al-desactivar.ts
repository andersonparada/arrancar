import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';

/**
 * Bancos no se desactiva mientras alguna empresa de la cuenta tenga la caja encendida (decisión del 2026-12-02). Lo
 * cuenta `cuentas_por_cobrar.empresas_con_caja_encendida`, una función `security definer` que devuelve solo un número y
 * solo responde por la cuenta de la transacción en curso. Consulta con esa misma transacción, no con otra conexión.
 */
export async function impedimentoDeBancos(cuentaId: string): Promise<string | null> {
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select cuentas_por_cobrar.empresas_con_caja_encendida(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  return `la caja de Ventas y cobros se usa en ${total} empresa(s) de la cuenta. Apáguela primero en Funciones.`;
}

const contarEmpresas = async (funcion: 'descargar' | 'entregar', cuentaId: string): Promise<number> => {
  const nombre =
    funcion === 'descargar' ? sql`empresas_con_ventas_por_descargar` : sql`empresas_con_mercaderia_sin_salir`;
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select cuentas_por_cobrar.${nombre}(${cuentaId}::uuid) as total`,
  );
  return Number(resultado.rows[0]?.total ?? 0);
};

const enEmpresas = (total: number) => `${total} ${total === 1 ? 'empresa' : 'empresas'} de la cuenta`;

/** Ventas y cobros no se desactiva con ventas por descargar: el mes se podría cerrar con ventas sin costo (§7.4). */
export async function impedimentoDeVentas(cuentaId: string): Promise<string | null> {
  const sinFactura = await impedimentoDeVentasSinFactura(cuentaId);
  if (sinFactura) return sinFactura;
  const total = await contarEmpresas('descargar', cuentaId);
  if (total === 0) return null;
  return `hay ventas por descargar en ${enEmpresas(total)}. Hay que descargarlas o anularlas antes.`;
}

/** Inventarios no se desactiva mientras algo vendido esté por salir de sus bodegas. */
export async function impedimentoDeInventarios(cuentaId: string): Promise<string | null> {
  const total = await contarEmpresas('entregar', cuentaId);
  if (total === 0) return null;
  return `hay ventas por descargar o pedidos con mercadería sin entregar en ${enEmpresas(total)}.`;
}

/**
 * Ni Factura electrónica, ni Ventas, ni el Libro se apagan con pedidos con certificador sin entregar o ventas que el
 * certificador rechazó: apagados no habría cómo corregirlos ni anularlos.
 */
export async function impedimentoDeVentasSinFactura(cuentaId: string): Promise<string | null> {
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select cuentas_por_cobrar.empresas_con_ventas_sin_factura(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  return `hay pedidos con certificador sin entregar o ventas con la factura rechazada en ${enEmpresas(total)}. Entréguelos, corríjalos o anúlelos antes.`;
}

/** Factura electrónica no se apaga mientras alguna forma de venta activa certifique (§3.4). */
export async function impedimentoDeFacturaElectronica(cuentaId: string): Promise<string | null> {
  const sinFactura = await impedimentoDeVentasSinFactura(cuentaId);
  if (sinFactura) return sinFactura;
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select cuentas_por_cobrar.empresas_con_formas_certificadoras(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  return `hay formas de venta que certifican en ${enEmpresas(total)}. Inactívelas o use «Volver al portal» en la conexión.`;
}

/**
 * Recetas y producción no se apaga mientras alguna empresa venda algo que se hace al momento: un producto activo que
 * descarga por receta, o algo así vendido que esté por salir de la bodega.
 */
export async function impedimentoDeProduccion(cuentaId: string): Promise<string | null> {
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select cuentas_por_cobrar.empresas_que_venden_por_receta(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  return `en ${enEmpresas(total)} hay productos que se hacen al venderlos o ventas suyas por descargar. Inactive esos productos y descargue lo pendiente antes.`;
}
