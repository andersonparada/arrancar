/** Lo común de las pruebas de ligar facturas con ventas ya anotadas sin factura (VCJ-9). */
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import type { EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { vender } from './ventas-vcj8.soporte.js';
import { CAJAS, P } from './ventas-y-cobros.soporte.js';

export async function conceptoDelMaiz(e: EscenarioConFactura): Promise<string> {
  const [producto] = await comoPropietario<{ id: string }>(
    'select concepto_de_ingreso_id as id from cuentas_por_cobrar.productos where id = $1',
    [e.productoId],
  );
  return producto!.id;
}

/** Un quintal de maíz a Q112.00 al cliente del escenario, sin factura. */
export const unQuintal = (e: EscenarioConFactura, { fiado = false, ...cambios }: Record<string, unknown> = {}) =>
  vender(e, {
    clienteId: e.clienteId,
    motivoDeControl: 'contingencia',
    lineas: [{ productoId: e.productoId, cantidad: '1' }],
    pagos: fiado ? [] : [{ medioId: e.medios.efectivo, monto: '112.00' }],
    condicion: fiado ? 'credito' : 'contado',
    ...cambios,
  });

let consecutivo = 0;

/** El cuerpo de una factura del Libro de Q112.00; `cambios` la ajusta. */
export function facturaDeUnQuintal(e: EscenarioConFactura, conceptoId: string, cambios: Record<string, unknown> = {}) {
  consecutivo += 1;
  return {
    ...{ tipo: 'factura', clienteId: e.clienteId, serie: 'LG', numero: String(consecutivo), fechaEmision: HOY },
    lineas: [{ conceptoDeIngresoId: conceptoId, total: '112.00' }],
    ...cambios,
  };
}

export const anularFactura = (e: EscenarioConFactura, documentoId: string) =>
  e.dueno.post(`${LIBRO}/${documentoId}/anular`, {
    causa: 'fel_anulada_en_la_sat',
    motivo: 'Anulada en la SAT',
    fechaDeAnulacion: HOY,
  });

/**
 * Pasa a Sofía a otra caja y le da permisos. Va por la base porque otro inicio de sesión pasa el límite de diez por
 * minuto del archivo.
 */
export async function sofiaEnOtraCaja(e: EscenarioConFactura, permisos: string[]) {
  const caja = await e.dueno.post(CAJAS, { nombre: 'Caja dos', localidadId: null, bodegaId: null, activa: true });
  expect(caja.estado, JSON.stringify(caja.cuerpo)).toBe(201);
  const { id } = (await e.sinTranscribir.get('/api/sesion')).cuerpo.usuario;
  for (const permiso of permisos) {
    await comoPropietario(
      `insert into core.rol_permisos (rol_id, permiso)
       select rol_id, $2 from core.usuario_roles where usuario_id = $1`,
      [id, permiso],
    );
  }
  await comoPropietario('update cuentas_por_cobrar.accesos_a_cajas set caja_id = $2 where usuario_id = $1', [
    id,
    caja.cuerpo.id,
  ]);
  await comoPropietario(
    'insert into empresas.accesos_a_localidades (empresa_id, usuario_id, localidad_id) values ($1, $2, $3)',
    [e.cuenta.empresaId, id, e.localidadId],
  );
  return { cliente: e.sinTranscribir, cajaId: caja.cuerpo.id as string };
}

export const PERMISO_TRANSCRIBIR = `${P}.dte.transcribir`;

export const regularizacionesDe = (ventaId: string) =>
  comoPropietario<{ vigente: boolean }>(
    'select vigente from cuentas_por_cobrar.regularizacion_ventas where venta_id = $1 order by vigente',
    [ventaId],
  );
