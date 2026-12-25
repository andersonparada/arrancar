/**
 * CXC-DG-G: una empresa que cobra de contado sin caja y compra a proveedores, con diciembre recorrido por un reloj de
 * mentira. Cada factura queda autorizada y en su contraseña, lista para pagar.
 */
import { expect } from 'vitest';
import { cuerpoDeContrasena, RUTA_DE_CONTRASENAS } from './cuentas-por-pagar-contrasenas.js';
import { DocumentosPorPagarDePrueba, proveedorConCredito } from './cuentas-por-pagar.js';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { configurarEmpresa, consultar, nitValido } from './escenario-de-documentos.js';
import { guardadoAl, prepararGuardado, type EscenarioDeGuardado } from './escenario-de-dinero-guardado.js';
import { P, VENTAS, ventaDe } from '../ventas-y-cobros.soporte.js';

export const PAGAR_CON_LO_GUARDADO = '/api/cuentas-por-pagar/pagos/con-dinero-guardado';
export const PAGOS = '/api/cuentas-por-pagar/pagos';
const DOCUMENTOS = '/api/cuentas-por-pagar/documentos';
/** Nombres que Terceros no confunda entre sí. */
const NOMBRES = ['Alfa', 'Bravo', 'Cobre', 'Delta', 'Eco', 'Fénix', 'Gama', 'Halcón', 'Índigo', 'Jade', 'Kilo', 'Lima'];

export const MODULOS_PARA_PAGAR_CON_LO_GUARDADO = [
  'terceros',
  'libro-de-compras',
  'bancos',
  'cuentas-por-pagar',
  'cuentas-por-cobrar',
];

export interface FacturaPorPagar {
  proveedorId: string;
  cargoId: string;
}

export interface EscenarioDePagoConLoGuardado extends EscenarioDeGuardado {
  /** Una factura con IVA incluido, emitida el día dado, de un proveedor nuevo o del que se diga. */
  factura(total: string, opciones?: { emitida?: string; proveedorId?: string }): Promise<FacturaPorPagar>;
}

interface Pedido {
  nombre: string;
  desde: string;
  modulos?: string[];
}

export async function prepararPagoConLoGuardado(
  entorno: EntornoApi,
  { nombre, desde, modulos = MODULOS_PARA_PAGAR_CON_LO_GUARDADO }: Pedido,
): Promise<EscenarioDePagoConLoGuardado> {
  const e = await prepararGuardado(entorno, { nombre, modulos, desde });
  await configurarEmpresa(e.cuenta);
  const facturar = await facturador(e, desde);
  return { ...e, factura: facturar };
}

async function facturador(e: EscenarioDeGuardado, desde: string): Promise<EscenarioDePagoConLoGuardado['factura']> {
  const concepto = await e.dueno.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Insumos', tipoPorOmision: 'bien', esProductoAgropecuario: false },
    ...{ esActivoFijo: false, activo: true },
  });
  const escenario = { cuenta: e.cuenta, conceptoId: concepto.cuerpo.id as string };
  const documentos = new DocumentosPorPagarDePrueba(escenario as never, desde);
  const nits = new Map<string, string>();
  let secuencia = 0;
  const proveedorNuevo = async () => {
    secuencia += 1;
    const datos = { nombre: `${NOMBRES[secuencia - 1]} S.A.`, nit: String(6100000 + secuencia), diasDeCredito: 30 };
    const { proveedorId, nitEmisor } = await proveedorConCredito(escenario as never, datos);
    nits.set(proveedorId, nitEmisor);
    return proveedorId;
  };
  return async (total, { emitida = desde, proveedorId } = {}) => {
    const proveedor = proveedorId ?? (await proveedorNuevo());
    const libroId = await documentos.registrar({
      ...{ proveedorId: proveedor, nitEmisor: nits.get(proveedor) ?? nitValido('1') },
      ...{ fechaEmision: emitida, fechaRecepcion: emitida },
      lineas: [{ conceptoId: escenario.conceptoId, total }],
    });
    const cargoId = (await documentos.fila(libroId))!.id;
    await autorizarYPonerEnContrasena(e.dueno, { proveedorId: proveedor, cargoId });
    return { proveedorId: proveedor, cargoId };
  };
}

async function autorizarYPonerEnContrasena(cliente: ClienteApi, { proveedorId, cargoId }: FacturaPorPagar) {
  const completado = await cliente.post(`${DOCUMENTOS}/registrar`, { documentos: [{ id: cargoId }] });
  expect(completado.estado, JSON.stringify(completado.cuerpo)).toBe(200);
  const autorizado = await cliente.post(`${DOCUMENTOS}/autorizar`, { ids: [cargoId] });
  expect(autorizado.estado, JSON.stringify(autorizado.cuerpo)).toBe(200);
  const cuerpo = cuerpoDeContrasena(proveedorId, [cargoId], { fechaDePago: '2027-01-15' });
  const contrasena = await cliente.post(RUTA_DE_CONTRASENAS, cuerpo);
  expect(contrasena.estado, JSON.stringify(contrasena.cuerpo)).toBe(201);
}

/** Una venta de contado sin caja de una empresa inscrita: cortes de Q50.00 en efectivo, que quedan guardados. */
export async function cobrarDeContado(e: EscenarioDeGuardado, monto: number): Promise<void> {
  const venta = ventaDe(e, {
    ...{ cajaId: e.cajaDirectaId, motivoDeControl: 'contingencia' },
    lineas: [{ productoId: e.productos.corte, cantidad: String(monto / 50) }],
    pagos: [{ medioId: e.medios.efectivo, monto: monto.toFixed(2) }],
  });
  const respuesta = await e.dueno.post(VENTAS, venta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

/** El cuerpo de pagar la factura con lo guardado, con su propia clave. */
export const pedidoDePago = (
  { proveedorId, cargoId }: FacturaPorPagar,
  monto: string,
  cambios: Record<string, unknown> = {},
) => ({ proveedorId, aplicaciones: [{ cargoId, monto }], claveDeIdempotencia: crypto.randomUUID(), ...cambios });

/** Cuántos pagos y salidas vigentes hay en la empresa. */
export async function pagosYSalidas(empresaId: string): Promise<{ pagos: number; salidas: number }> {
  const [fila] = await consultar<{ pagos: string; salidas: string }>(
    `select (select count(*) from cuentas_por_pagar.pagos where empresa_id = $1 and estado = 'vigente')::text as pagos,
            (select count(*) from cuentas_por_cobrar.salidas_de_valores
              where empresa_id = $1 and estado = 'vigente')::text as salidas`,
    [empresaId],
  );
  return { pagos: Number(fila!.pagos), salidas: Number(fila!.salidas) };
}

/** Deja exactamente ese efectivo guardado hoy, sacando lo que sobra o vendiendo lo que falta. */
export async function dejarGuardado(e: EscenarioDeGuardado, monto: number, hoy: string): Promise<void> {
  const hay = Number((await guardadoAl(e, hoy)).efectivo);
  if (hay < monto) await cobrarDeContado(e, monto - hay);
  if (hay > monto) {
    const salida = { destino: 'otro', entregadoA: 'Ana', motivo: 'Cuadrar', efectivo: (hay - monto).toFixed(2) };
    const respuesta = await e.dueno.post(`/api/${P}/salidas-de-valores`, salida);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  }
}
