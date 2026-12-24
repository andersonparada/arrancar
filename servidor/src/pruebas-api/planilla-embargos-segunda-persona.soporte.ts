/** PL-EMB-1, 3a: una empresa con una persona, sin órdenes todavía, y quien autoriza lo que no hace una sola persona. */
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { crearAutorizador, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';

export const MOTIVO_DEL_CAMBIO = 'El juzgado lo manda en el oficio';

export async function empresaParaEmbargos(entorno: EntornoApi, nombre: string) {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre,
    usuario: nombre.toLowerCase().replaceAll(/[^a-z]/g, ''),
    modulos: ['terceros', 'planilla'],
  });
  const escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  const autorizador = await crearAutorizador(entorno, cuenta, nombre);
  const cliente = cuenta.propietario;
  return {
    cuenta,
    escenario,
    autorizador,
    registrar: (cambios: Record<string, unknown> = {}) => crearDescuento(cliente, embargoDe(escenario, cambios)),
    pedir: (id: string, accion: string, cuerpo: Record<string, unknown> = {}) =>
      cliente.post(`${RUTA_DE_DESCUENTOS}/${id}/${accion}`, { motivo: MOTIVO_DEL_CAMBIO, ...cuerpo }),
    corregir: (id: string, cambios: Record<string, unknown>) =>
      cliente.put(`${RUTA_DE_DESCUENTOS}/${id}`, embargoDe(escenario, cambios)),
    ficha: async (id: string) => (await cliente.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo,
    /** Las solicitudes pendientes de una orden. */
    pendientes: async (id: string) =>
      (
        (await cliente.get('/api/planilla/autorizaciones-de-embargos?estado=solicitada')).cuerpo as Array<{
          id: string;
          descuentoId: string;
          tipo: string;
        }>
      ).filter((solicitud) => solicitud.descuentoId === id),
    autorizar: (solicitudId: string, quien = autorizador) => resolverSolicitud(quien, solicitudId),
    /** Un `update` del descuento con el rol de la aplicación, sin pasar por los casos de uso. */
    escribir: async (id: string, asignacion: string) => {
      const [orden] = await comoPropietario<{ creado_por: string }>(
        'select creado_por from planilla.descuentos_programados where id = $1',
        [id],
      );
      return comoUsuario({ cuenta, usuarioId: orden!.creado_por }, (sql) =>
        sql(`update planilla.descuentos_programados set ${asignacion} where id = $1 returning id`, [id]),
      );
    },
  };
}

export type EmpresaParaEmbargos = Awaited<ReturnType<typeof empresaParaEmbargos>>;
