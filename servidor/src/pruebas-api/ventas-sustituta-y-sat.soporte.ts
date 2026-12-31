/** La sustituta hecha por fuera y lo que la SAT dice de ella en la conciliación (FEL-C18A). */
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { filaDeEmitidos, subirEmitidos, xlsDeEmitidos } from './soporte/escenario-de-bandeja-de-ventas.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { NIT_DEL_CLIENTE } from './soporte/escenario-de-ventas.js';
import type { VentaCertificadaEnLaSat } from './ventas-con-aceptacion.soporte.js';
import type { EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

export async function nitDelEmisor(e: EscenarioConCertificador): Promise<string> {
  const [conexion] = await comoPropietario<{ nit_del_emisor: string }>(
    'select nit_del_emisor from facturacion_fel.conexiones where id = $1',
    [e.conexionId],
  );
  return conexion!.nit_del_emisor;
}

export const sustitutaPorFuera = (
  e: EscenarioConCertificador,
  venta: VentaCertificadaEnLaSat,
  { autorizacion, numero }: { autorizacion: string; numero: string },
) =>
  e.dueno.post(`${VENTAS}/${venta.ventaId}/sustituta-externa`, {
    ...{ serie: 'PORTAL', numero, autorizacion, fechaDeEmision: HOY },
  });

export const filaDe = (
  nit: string,
  { autorizacion, serie, numero }: { autorizacion: string; serie: string; numero: string },
  cambios: Record<string, string> = {},
) =>
  filaDeEmitidos({
    ...{ 'Número de Autorización': autorizacion, Serie: serie, 'Número del DTE': numero },
    ...{ 'NIT del emisor': nit, 'ID del receptor': NIT_DEL_CLIENTE, ...cambios },
  });

export async function importar(e: EscenarioConCertificador, ...filas: string[][]): Promise<void> {
  const respuesta = await subirEmitidos(e.cuenta.propietario, xlsDeEmitidos(filas));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export const cuadreDelMes = async (e: EscenarioConCertificador) =>
  (await e.cuenta.propietario.get(`/api/libro-de-ventas/cuadre/${HOY.slice(0, 7)}`)).cuerpo;
