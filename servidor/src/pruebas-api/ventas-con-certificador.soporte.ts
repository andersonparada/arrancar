/** El escenario de FEL-C3: una empresa de práctica con su forma con certificador, caja, bodega y cartera. */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { conectarSimulador, marcarDePractica } from './facturacion-fel.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import { NIT_DEL_CLIENTE, registrarCliente } from './soporte/escenario-de-ventas.js';
import { crearLocalidad, crearMaiz } from './ventas-con-factura.soporte.js';
import { prepararVcj8, type EscenarioVcj8 } from './ventas-vcj8.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

export const VENDER_CON_CERTIFICADOR = `${VENTAS}/con-certificador`;
export const FORMAS_CON_CERTIFICADOR = `/api/${P}/formas-con-certificador`;
const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'inventarios', 'cuentas-por-cobrar'];

export interface EscenarioConCertificador extends EscenarioVcj8 {
  referencias: ReferenciasDeArticulo;
  bodegaId: string;
  articuloId: string;
  /** Maíz a Q112.00, con concepto de ingreso. */
  maizId: string;
  clienteId: string;
  localidadId: string;
  conexionId: string;
  formaFacturaId: string;
  formaCambiariaId: string;
}

/** Lo que el establecimiento necesita para emitir. */
const completarEstablecimiento = (localidadId: string) =>
  comoPropietario(
    `update empresas.localidades set codigo_establecimiento_sat = 1, direccion = 'Km 10 a la finca',
       departamento_codigo = '01', municipio_codigo = '01', codigo_postal = '01001' where id = $1`,
    [localidadId],
  );

async function crearForma(e: EscenarioVcj8, datos: Record<string, unknown>): Promise<string> {
  const creada = await e.cuenta.propietario.post(FORMAS_CON_CERTIFICADOR, { admiteCredito: true, ...datos });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id;
}

export async function prepararConCertificador(
  entorno: EntornoApi,
  nombre: string,
  otros: string[] = [],
): Promise<EscenarioConCertificador> {
  const e = await prepararVcj8(entorno, nombre, ['facturacion-fel', ...MODULOS, ...otros]);
  await marcarDePractica(entorno, e.cuenta);
  await configurarEmpresa(e.cuenta, { regimenIsr: 'utilidades' });
  const conexionId = await conectarSimulador(e.cuenta);
  const { productoId, bodegaId, articuloId, referencias } = await crearMaiz(e);
  const localidadId = await crearLocalidad(e.cuenta.empresaId);
  await completarEstablecimiento(localidadId);
  const comun = { conexionId, localidadId };
  return {
    ...e,
    ...{ conexionId, localidadId, bodegaId, articuloId, maizId: productoId, referencias },
    clienteId: (await registrarCliente(e.cuenta, 'Molino San Juan', { nit: NIT_DEL_CLIENTE })).clienteId,
    formaFacturaId: await crearForma(e, { ...comun, nombre: 'Factura', tipoDte: 'FACT' }),
    formaCambiariaId: await crearForma(e, { ...comun, nombre: 'Cambiaria', tipoDte: 'FCAM' }),
  };
}

/** Diez de maíz (Q1,120.00) de contado a consumidor final; cada prueba cambia solo lo suyo. */
export function ventaCertificada(e: EscenarioConCertificador, cambios: Record<string, unknown> = {}) {
  return {
    ...{ cajaId: e.cajaId, formaId: e.formaFacturaId, claveDeIdempotencia: randomUUID() },
    lineas: [{ productoId: e.maizId, cantidad: '10' }],
    pagos: [{ medioId: e.medios.efectivo, monto: '1120.00' }],
    ...cambios,
  };
}

export const venderCertificada = (e: EscenarioConCertificador, cambios: Record<string, unknown> = {}) =>
  e.dueno.post(VENDER_CON_CERTIFICADOR, ventaCertificada(e, cambios));

/** La solicitud de factura de una venta, con su documento. */
export async function solicitudDe(ventaId: string) {
  const [fila] = await comoPropietario<{ estado: string; tipo_dte: string; documento: DocumentoGuardado }>(
    `select s.estado, s.tipo_dte, d.documento from facturacion_fel.solicitudes s
       join facturacion_fel.contenidos_de_solicitud d on d.solicitud_id = s.id
      where s.recurso_dueno = 'cuentas-por-cobrar.ventas' and s.documento_dueno_id = $1`,
    [ventaId],
  );
  return fila ?? null;
}

/** Todo lo que quedó escrito de la venta. */
export async function rastroDe(ventaId: string) {
  const [venta] = await comoPropietario<Record<string, unknown>>(
    `select v.estado_fiscal, v.fecha_de_emision::text as fecha_de_emision, v.cargo_id,
            c.medio, c.captura, c.verificacion, c.solicitud_id, c.xml_archivo_id, d.total::text as total,
            d.iva::text as iva, d.cliente_id as cliente_del_libro, d.destino, d.id as documento_id
       from cuentas_por_cobrar.ventas v
       left join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id
       left join libro_de_ventas.documentos d on d.id = c.documento_de_libro_id
      where v.id = $1`,
    [ventaId],
  );
  const recibos = await comoPropietario<{ monto: string; fecha: string; aplicado: string }>(
    `select c.monto::text as monto, c.fecha::text as fecha,
            coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
                       where a.cobro_id = c.id), 0)::text as aplicado
       from cuentas_por_cobrar.cobros c where c.venta_id = $1 order by c.monto`,
    [ventaId],
  );
  return { ...venta!, recibos } as Record<string, any>;
}

export interface DocumentoGuardado {
  emitidoEn: string;
  totalCentavos: number;
  emisor: { codigoDeEstablecimiento: number; regimenIva: string };
  receptor: { clase: string; identificacion: string; nombre: string };
  lineas: { cantidad: string; precioUnitario: string; totalCentavos: number; escenarioDeExencion: number | null }[];
  abonos: { montoCentavos: number; venceEl: string }[];
}

/** Para las pruebas de las notas que no son de la segunda persona: las rebajas de la empresa no la piden. */
export async function sinSegundaPersonaEnLasRebajas(entorno: EntornoApi, empresaId: string): Promise<void> {
  await fijarRebajaSinAutorizacion(entorno, empresaId, 1_000_000);
}

export async function fijarRebajaSinAutorizacion(entorno: EntornoApi, empresaId: string, valor: number): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  const clave = `${P}.notas_de_venta.monto_sin_autorizacion`;
  const cambio = await entorno.soporte.put(`/api/configuracion/${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBeLessThan(300);
}
