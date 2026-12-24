/** PL-EMB-1: lo que comparten las pruebas de los cambios sobre una orden con dinero retenido. */
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import { resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS, oficioDe } from './planilla-descuentos.soporte.js';
import type { EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

/** Lo que hoy se puede devolver al trabajador de la orden ya retenida, preguntado a la base. */
export async function devolvibleDe(base: EmbargoRetenido): Promise<string> {
  const [orden] = await comoPropietario<{ creado_por: string }>(
    'select creado_por from planilla.descuentos_programados where id = $1',
    [base.embargoId],
  );
  return comoUsuario({ cuenta: base.cuenta, usuarioId: orden!.creado_por }, async (sql) => {
    const [fila] = await sql<{ monto: string }>('select planilla.devolvible_de_embargo($1, null) as monto', [
      base.embargoId,
    ]);
    return fila!.monto;
  });
}

export const MOTIVO_DE_LA_CORRECCION = 'El juzgado lo aclara en otro oficio';

export interface Solicitud {
  id: string;
  descuentoId: string;
  tipo: string;
}

export function herramientasDe(base: EmbargoRetenido) {
  const cliente = base.cuenta.propietario;
  return {
    ficha: async (id: string) => (await cliente.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo,
    cambiar: (id: string, parte: 'oficio' | 'entrega' | 'recepcion', cuerpo: Record<string, unknown>) =>
      cliente.put(`${RUTA_DE_DESCUENTOS}/${id}/${parte}`, { motivo: MOTIVO_DE_LA_CORRECCION, ...cuerpo }),
    pendientes: async (id: string) =>
      ((await cliente.get('/api/planilla/autorizaciones-de-embargos?estado=solicitada')).cuerpo as Solicitud[]).filter(
        (solicitud) => solicitud.descuentoId === id,
      ),
    autorizar: (solicitudId: string) => resolverSolicitud(base.autorizador, solicitudId),
    /** Un `update` con el rol de la aplicación, sin pasar por los casos de uso. */
    escribir: async (tabla: 'descuentos_programados' | 'ordenes_de_embargo', id: string, asignacion: string) => {
      const [orden] = await comoPropietario<{ creado_por: string }>(
        'select creado_por from planilla.descuentos_programados where id = $1',
        [id],
      );
      const llave = tabla === 'ordenes_de_embargo' ? 'descuento_id' : 'id';
      return comoUsuario({ cuenta: base.cuenta, usuarioId: orden!.creado_por }, (sql) =>
        sql(`update planilla.${tabla} set ${asignacion} where ${llave} = $1 returning 1`, [id]),
      );
    },
  };
}

/** El cuerpo completo del oficio de una orden, como lo manda la pantalla al completarlo o corregirlo. */
export const oficioCompleto = (cambios: Record<string, unknown> = {}) => ({ ...oficioDe(cambios), ...cambios });

export function autorizada(respuesta: { estado: number; cuerpo: unknown }): void {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export const avisosDe = (respuesta: { cuerpo: unknown }): string[] =>
  ((respuesta.cuerpo as { advertencias?: { codigo: string }[] }).advertencias ?? []).map((aviso) => aviso.codigo);
