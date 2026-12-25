import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { RUTA_DE_PARTIDAS } from './escenario-de-hechos-api.js';

/** El cuerpo de una petición que debe salir bien. */
export async function exitosa(peticion: Promise<{ estado: number; cuerpo: any }>, estado = 200): Promise<any> {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
}

/** Las fichas de todas las partidas de un movimiento de Bancos, vigentes o no. */
export async function partidasDelMovimiento(usuario: ClienteApi, movimientoId: string): Promise<any[]> {
  const partidas = await exitosa(
    usuario.get(`${RUTA_DE_PARTIDAS}?origenModulo=bancos.movimientos&origenDocumentoId=${movimientoId}`),
  );
  const fichas = [];
  for (const { id } of partidas.elementos) fichas.push(await exitosa(usuario.get(`${RUTA_DE_PARTIDAS}/${id}`)));
  return fichas;
}

/** Sus líneas en «Anticipos de clientes» (1.5), la cuenta que pide tercero de estas pruebas. */
export const enAnticipos = (partida: any): any[] => partida.lineas.filter((l: any) => l.cuentaCodigo === '1.5');
