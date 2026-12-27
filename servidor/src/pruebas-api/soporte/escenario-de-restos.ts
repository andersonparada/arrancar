/** Los pasos de las pruebas de los restos de compra (INV-5f): comprar, recibir en parte, descartar y devolver. */
import { expect } from 'vitest';
import { documentoDeLaLinea } from './escenario-de-causa-del-descarte.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  RUTA_POR_RECIBIR,
  type EscenarioDeRecepciones,
} from './escenario-de-recepciones.js';

export const RUTA_RESTOS = `${RUTA_POR_RECIBIR}/restos`;

/** Una factura de Q1,000.00 más IVA en el puente, con `recibido` quetzales ya en bodega. */
export async function comprarYRecibir(e: EscenarioDeRecepciones, recibido: string | null = '800.00') {
  const factura = await registrarDocumento(e, { lineas: [lineaDeInventario(e)] });
  const lineaId = factura.lineaIds[0]!;
  if (recibido === null) return { lineaId, documentoId: factura.documentoId, entradaId: '', recepcionId: '' };
  const respuesta = await recibir(e, [renglonDeRecepcion(e, lineaId, { cantidad: '8', monto: recibido })]);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const [documento] = respuesta.cuerpo.documentos;
  return {
    lineaId,
    documentoId: factura.documentoId,
    entradaId: documento.renglones[0].movimientoId as string,
    recepcionId: documento.id as string,
  };
}

/** La nota de crédito de la factura; con la marca abona el puente y sin ella, el gasto. */
export async function notaDe(e: EscenarioDeRecepciones, lineaId: string, { total = '224.00', marcada = true } = {}) {
  const nota = await registrarDocumento(e, {
    ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: await documentoDeLaLinea(lineaId) },
    lineas: [lineaDeInventario(e, total, { esInventario: marcada })],
  });
  return { documentoId: nota.documentoId, lineaId: nota.lineaIds[0]! };
}

export const pedirResto = (
  e: EscenarioDeRecepciones,
  lineaId: string,
  datos: { causa: string; monto?: string; lineaCompensadaId?: string },
) =>
  e.cuenta.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar-resto`, {
    ...{ monto: '200.00', motivo: 'No llegó' },
    ...datos,
  });

export async function descartarResto(
  e: EscenarioDeRecepciones,
  lineaId: string,
  datos: Parameters<typeof pedirResto>[2],
) {
  const respuesta = await pedirResto(e, lineaId, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { restoId: string; avisos: string[] };
}

export async function devolverResto(e: EscenarioDeRecepciones, restoId: string) {
  const respuesta = await e.cuenta.propietario.post(`${RUTA_RESTOS}/${restoId}/devolver`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}
