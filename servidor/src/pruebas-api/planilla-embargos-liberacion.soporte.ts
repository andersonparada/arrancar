/** PL-EMB-1, paso 6a: un embargo retenido y frenado por otra orden que va delante, y lo que se pide por la API. */
import { PgDialect } from 'drizzle-orm/pg-core';
import { expect } from 'vitest';
import {
  consultaDeLineasRetenidas,
  type FilaRetenida,
} from '../modulos/planilla/infraestructura/persistencia/lineas-retenidas.consulta.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { como, prepararRetencion } from './planilla-retenciones.soporte.js';

export const BANDEJA = '/api/planilla/autorizaciones-de-embargos';

/** Otra orden común, recibida antes y sin tope: va delante de la retenida y le disputa lo que retuvo. */
export async function prepararLineaFrenada(entorno: EntornoApi, nombre: string) {
  const base = await prepararRetencion(entorno, nombre);
  const delante = await crearDescuento(
    base.cuenta.propietario,
    embargoDe(base.escenario, {
      expediente: '01234-2026-00077',
      fechaDeNotificacion: '2026-02-01',
      cuota: '100000.00',
    }),
  );
  return { ...base, delanteId: delante.id };
}

export type LineaFrenada = Awaited<ReturnType<typeof prepararLineaFrenada>>;

/** Qué hacer con lo retenido: entregarlo al acreedor, nombrando a la orden de delante y diciendo a cuál favorece. */
export const resolucionSobreLoRetenido = (base: LineaFrenada, favoreceAEsta = true) => ({
  tipo: 'sobre_lo_retenido',
  destinoDeLoRetenido: 'entregar_al_acreedor',
  firmeza: null,
  favoreceAEsta,
  otrasOrdenes: [{ descuentoId: base.delanteId, favorecida: !favoreceAEsta }],
});

export const registrarSobreLoRetenido = (cliente: ClienteApi, base: LineaFrenada, favoreceAEsta = true) =>
  registrarLevantamiento(cliente, base.embargoId, resolucionSobreLoRetenido(base, favoreceAEsta));

export const pedirLiberacion = (
  cliente: ClienteApi,
  base: LineaFrenada,
  cuerpo: { resolucionId: string; monto?: string },
) =>
  cliente.post(`/api/planilla/descuentos/${base.embargoId}/liberaciones`, {
    lineaDeReciboId: base.linea.id,
    monto: base.linea.monto,
    motivo: 'El juzgado manda entregarlo al acreedor',
    ...cuerpo,
  });

export async function huellaDe(cliente: ClienteApi, autorizacionId: string): Promise<string> {
  const respuesta = await cliente.get(`${BANDEJA}/${autorizacionId}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.loRevisado.huellaDeLoRevisado as string;
}

/** Autorizar con la casilla y con lo que ve ahora mismo quien autoriza. */
export async function autorizarLiberacion(cliente: ClienteApi, autorizacionId: string, huella?: string) {
  return cliente.post(`${BANDEJA}/${autorizacionId}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
    huellaDeLoRevisado: huella ?? (await huellaDe(cliente, autorizacionId)),
  });
}

export async function lineaEnLaLista(cliente: ClienteApi, lineaId: string) {
  const respuesta = await cliente.get('/api/planilla/retenciones');
  return (respuesta.cuerpo.lineas as Array<Record<string, any>>).find((linea) => linea.lineaId === lineaId)!;
}

export const retirar = (cliente: ClienteApi, autorizacionId: string) =>
  cliente.post(`${BANDEJA}/${autorizacionId}/retirar`, {});

/** Lo que la consulta de lo retenido dice de las liberaciones de la línea, con las órdenes en orden fijo. */
export async function liberacionesDe(base: LineaFrenada, cliente: ClienteApi) {
  const usuarioId = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const { sql: texto, params } = new PgDialect().sqlToQuery(consultaDeLineasRetenidas());
  const [fila] = await como(base, usuarioId, (sql) => sql<FilaRetenida>(texto, params));
  return fila!.liberaciones.map(({ monto, nombradas }) => ({
    monto: Number(monto).toFixed(2),
    nombradas: [...nombradas].sort(),
  }));
}

export const autorizacionesDe = (base: LineaFrenada) =>
  comoPropietario<{ tipo: string; estado: string; en_disputa_medido: string | null }>(
    `select tipo, estado, en_disputa_medido from planilla.autorizaciones_de_embargos
      where descuento_id = $1 order by creado_en`,
    [base.embargoId],
  );
