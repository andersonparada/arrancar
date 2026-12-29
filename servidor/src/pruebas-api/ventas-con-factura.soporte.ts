/** El escenario de la venta con factura (VCJ-9): una finca con NIT, cartera, bodega con maíz y un cliente. */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, HOY } from './soporte/escenario-de-documentos.js';
import { registrarCliente, NIT_DEL_CLIENTE } from './soporte/escenario-de-ventas.js';
import { crearArticulo, crearBodega } from './soporte/escenario-de-kardex.js';
import { crearReferencias } from './inventarios.soporte.js';
import { crearProducto, ingresar, ponerBodegaEnLaCaja } from './ventas-con-descarga.soporte.js';
import { crearPersona, darCaja, prepararVcj8, type EscenarioVcj8 } from './ventas-vcj8.soporte.js';
import { autorizarVenta, P } from './ventas-y-cobros.soporte.js';

export const REGISTRAR_CON_FACTURA = `/api/${P}/ventas/con-factura`;
const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'inventarios', 'cuentas-por-cobrar'];

export interface EscenarioConFactura extends EscenarioVcj8 {
  bodegaId: string;
  articuloId: string;
  productoId: string;
  clienteId: string;
  exportador: { clienteId: string; terceroId: string };
  localidadId: string;
  /** Vende, pero no puede transcribir facturas. */
  sinTranscribir: ClienteApi;
}

export async function crearLocalidad(empresaId: string): Promise<string> {
  const [tipo] = await comoPropietario<{ id: string }>(
    `insert into empresas.tipos_de_localidad (empresa_id, nombre) values ($1, 'Finca') returning id`,
    [empresaId],
  );
  const [localidad] = await comoPropietario<{ id: string }>(
    `insert into empresas.localidades (empresa_id, tipo_id, codigo, nombre) values ($1, $2, 'L1', 'La finca') returning id`,
    [empresaId, tipo!.id],
  );
  return localidad!.id;
}

/** Un producto de maíz con existencia de sobra, con su concepto de ingreso. */
export async function crearMaiz(e: EscenarioVcj8) {
  const { propietario } = e.cuenta;
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const conBodega = { ...e, referencias, bodegaId };
  await ponerBodegaEnLaCaja(conBodega, e.cajaId, 'Caja uno');
  const articuloId = await crearArticulo(propietario, referencias);
  await ingresar(conBodega, { articuloId, cantidad: 100_000 });
  const concepto = await propietario.post('/api/libro-de-ventas/conceptos-de-ingreso', {
    ...{ nombre: 'Venta de granos', tipo: 'bien', activo: true },
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  const productoId = await crearProducto(conBodega, {
    ...{ articuloId, descarga: 'existencia', precio: '112.00', conceptoDeIngresoId: concepto.cuerpo.id },
  });
  return { referencias, bodegaId, articuloId, productoId };
}

export async function prepararConFactura(
  entorno: EntornoApi,
  nombre: string,
  otros: string[] = [],
): Promise<EscenarioConFactura> {
  const e = await prepararVcj8(entorno, nombre, [...MODULOS, ...otros]);
  await configurarEmpresa(e.cuenta);
  const vendedor = await crearPersona(entorno, e, { nombres: 'Sofia', permisos: ['ventas.crear', 'cajas.ver'] });
  await darCaja(entorno, e, { usuarioId: vendedor.id, cajaIds: [e.cajaId] });
  const { clienteId } = await registrarCliente(e.cuenta, 'Molino San Juan', { nit: NIT_DEL_CLIENTE });
  return {
    ...e,
    ...(await crearMaiz(e)),
    clienteId,
    exportador: await registrarCliente(e.cuenta, 'Exportadora del Sur', { nit: '11111119' }),
    localidadId: await crearLocalidad(e.cuenta.empresaId),
    sinTranscribir: vendedor.cliente,
  };
}

let consecutivo = 0;

/** Cien quintales a Q112.00 al crédito; cada prueba dice solo lo que cambia. */
export function conFactura(e: EscenarioConFactura, cambios: Record<string, unknown> = {}) {
  consecutivo += 1;
  return {
    ...{ cajaId: e.cajaId, claveDeIdempotencia: randomUUID(), clienteId: e.clienteId, localidadId: e.localidadId },
    ...{ tipoDte: 'FACT', serie: 'FIN', numero: String(consecutivo), autorizacion: randomUUID() },
    ...{ fechaDeEmision: HOY, total: '11200.00', condicion: 'credito', pagos: [] },
    lineas: [{ productoId: e.productoId, cantidad: '100', precioUnitario: '112.00' }],
    ...cambios,
  };
}

/** El código de respuesta de soporte, que consulta pero no vende. */
export async function intentoDeSoporte(entorno: EntornoApi, e: EscenarioConFactura, solicitud: unknown) {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  return (await entorno.soporte.post(REGISTRAR_CON_FACTURA, solicitud as Record<string, unknown>)).estado;
}

interface Estado {
  documentos: { id: string; total: string; iva: string; estado: string }[];
  cargos: { total: string; saldo: string }[];
  recibos: { monto: string; clase: string }[];
}

const DEL_LIBRO = `from libro_de_ventas.documentos d where d.autorizacion_fel = $1`;

/** Lo que quedó de una factura en el libro y en la cartera. */
export async function estadoDe(autorizacion: string): Promise<Estado> {
  const documentos = await comoPropietario<Estado['documentos'][number]>(
    `select d.id, d.total, d.iva, d.estado ${DEL_LIBRO}`,
    [autorizacion],
  );
  const cargos = await comoPropietario<Estado['cargos'][number]>(
    `select c.total, (c.total - coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
       where a.cargo_id = c.id and a.vigente), 0))::numeric(14,2)::text as saldo
     from cuentas_por_cobrar.documentos c where c.estado = 'vigente' and c.documento_id in (select d.id ${DEL_LIBRO})`,
    [autorizacion],
  );
  const recibos = await comoPropietario<Estado['recibos'][number]>(
    `select r.monto, r.clase_de_recibo as clase from cuentas_por_cobrar.cobros r
     where r.estado = 'vigente' and r.venta_id in (select v.id from cuentas_por_cobrar.ventas v
       join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id where c.autorizacion::text = lower($1))`,
    [autorizacion],
  );
  return { documentos, cargos, recibos };
}

export interface AnulacionDePrueba {
  causa: 'fel_anulada_en_la_sat' | 'error_de_captura';
  /** La causa con que se pidió la autorización; por omisión, la misma. */
  causaAutorizada?: string;
  motivo?: string;
}

/** El dueño anula la venta con factura, autorizado por la segunda persona, con la mercadería de regreso. */
export async function anularConFactura(
  e: EscenarioConFactura,
  venta: { id: string; total: string },
  { causa, causaAutorizada = causa, motivo = 'Se escribió mal' }: AnulacionDePrueba,
) {
  const autorizacionId = await autorizarVenta(e, {
    ...{ accion: 'anular_venta', referencia: venta.id, causa: causaAutorizada },
    montoEnCentavos: Math.round(Number(venta.total) * 100),
  });
  return e.dueno.post(`/api/${P}/ventas/${venta.id}/anular`, {
    ...{ causa, motivo, autorizacionId, mercaderia: { volvio: true } },
    ...(causa === 'fel_anulada_en_la_sat' && { fechaDeAnulacionSat: HOY }),
  });
}
