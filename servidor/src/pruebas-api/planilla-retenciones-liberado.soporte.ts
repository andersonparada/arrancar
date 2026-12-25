/** PL-EMB-1, paso 6b: una línea frenada, liberada entre dos personas y lista para pagarse. */
import { expect } from 'vitest';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { PERMISOS_PARA_AUTORIZAR, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import {
  autorizarLiberacion,
  BANDEJA,
  pedirLiberacion,
  prepararLineaFrenada,
  registrarSobreLoRetenido,
  type LineaFrenada,
} from './planilla-embargos-liberacion.soporte.js';
import {
  PERMISOS_DE_CAJERO,
  porTransferencia,
  RUTA_DE_PAGOS_DE_RETENCIONES,
} from './planilla-retenciones-pago.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';

/** X registró la orden y puso el receptor; Y autoriza lo que X pide. Los dos pueden pagar y anular. */
export async function prepararLiberada(entorno: EntornoApi, nombre: string) {
  const base = await prepararLineaFrenada(entorno, nombre);
  const x = base.cuenta.propietario;
  const y = await crearUsuarioConPermisos(entorno, base.cuenta, {
    nombres: 'Segunda',
    apellidos: 'Persona',
    permisos: [...new Set([...PERMISOS_PARA_AUTORIZAR, ...PERMISOS_DE_CAJERO, 'planilla.retenciones.anular'])],
  });
  const autorizacionId = await liberar(base, { pide: x, autoriza: y });
  return { ...base, x, y, autorizacionId };
}

export async function liberar(
  base: LineaFrenada,
  { pide, autoriza }: { pide: ClienteApi; autoriza: ClienteApi },
): Promise<string> {
  const resolucionId = await registrarSobreLoRetenido(pide, base);
  const pedida = await pedirLiberacion(pide, base, { resolucionId });
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  const autorizada = await autorizarLiberacion(autoriza, pedida.cuerpo.id);
  expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
  return pedida.cuerpo.id as string;
}

export const pagarLoLiberado = (
  base: Pick<LineaFrenada, 'cuentaBancariaId' | 'linea'>,
  cliente: ClienteApi,
  cambios: Record<string, unknown> = {},
) =>
  cliente.post(
    RUTA_DE_PAGOS_DE_RETENCIONES,
    porTransferencia(base, [], { lineaIdsLiberadas: [base.linea.id], ...cambios }),
  );

/** La orden que va delante se anula entre las dos personas: deja de contar y su disputa desaparece. */
export async function anularLaDeDelante({ x, y, delanteId }: Awaited<ReturnType<typeof prepararLiberada>>) {
  const anular = await x.post(`${RUTA_DE_DESCUENTOS}/${delanteId}/anular`, {
    motivo: 'Se registró a la persona equivocada',
  });
  expect(anular.estado, JSON.stringify(anular.cuerpo)).toBeLessThan(300);
  await resolverPendiente(x, y, 'anular');
}

/** La segunda persona autoriza la solicitud pendiente de ese tipo. */
export async function resolverPendiente(x: ClienteApi, y: ClienteApi, tipo: string) {
  const bandeja = await x.get(`${BANDEJA}?estado=solicitada`);
  const solicitud = (bandeja.cuerpo as Array<{ id: string; tipo: string }>).find((s) => s.tipo === tipo);
  expect((await resolverSolicitud(y, solicitud!.id)).estado).toBe(200);
}
