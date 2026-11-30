import { expect } from 'vitest';
import { DocumentosPorPagarDePrueba } from './cuentas-por-pagar.js';
import type { EntornoApi } from './entorno-api.js';
import { RUTA_DE_PARTIDAS, prepararEscenarioDeHechos, type EscenarioDeHechos } from './escenario-de-hechos-api.js';

export const RUTA_DE_REPORTES = '/api/contabilidad/reportes';
export const ENERO = '2026-01-15';

export interface EscenarioDeReportes extends EscenarioDeHechos {
  documentos: DocumentosPorPagarDePrueba;
  /** El documento de compra (Q1,120.00: gasto Q1,000.00, IVA Q120.00, proveedores Q1,120.00), partida 1. */
  documentoId: string;
  /** Partidas manuales del 1 de enero: un diario (2) y una apertura (3), con números mayores que el documento. */
  partidaDiarioId: string;
  partidaAperturaId: string;
}

/** Escribe una partida manual y la contabiliza; devuelve su id. */
export async function partidaManual(escenario: EscenarioDeHechos, cuerpo: Record<string, unknown>): Promise<string> {
  const { propietario } = escenario.cuenta;
  const creada = await propietario.post(RUTA_DE_PARTIDAS, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const hecha = await propietario.post(`${RUTA_DE_PARTIDAS}/${creada.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
  return creada.cuerpo.id as string;
}

/**
 * La empresa de los reportes de enero de 2026: un documento de compra (partida automática 1 del 15 de enero) y, del
 * 1 de enero, un diario con un auxiliar de proveedores (partida 2) y una apertura (partida 3). Así el Diario debe
 * ordenar la apertura primero aunque tenga el número más alto.
 */
export async function prepararEscenarioDeReportes(entorno: EntornoApi, usuario: string): Promise<EscenarioDeReportes> {
  const base = await prepararEscenarioDeHechos(entorno, usuario);
  const documentos = new DocumentosPorPagarDePrueba(base, ENERO);
  const documentoId = await documentos.registrar({ fechaRecepcion: ENERO });
  const { cuentas, terceroId } = base;
  const partidaDiarioId = await partidaManual(base, {
    tipo: 'diario',
    fecha: '2026-01-01',
    glosa: 'Ajuste a mano en proveedores',
    referenciaDeRespaldo: 'Hoja de trabajo del contador',
    lineas: [
      { cuentaId: cuentas.proveedores, debe: '100.00', haber: '0', terceroId },
      { cuentaId: cuentas.gasto, debe: '0', haber: '100.00' },
    ],
  });
  const partidaAperturaId = await partidaManual(base, {
    tipo: 'apertura',
    fecha: '2026-01-01',
    glosa: 'Apertura del contador',
    lineas: [
      { cuentaId: cuentas.iva, debe: '50.00', haber: '0' },
      { cuentaId: cuentas.retenciones, debe: '0', haber: '50.00' },
    ],
  });
  return { ...base, documentos, documentoId, partidaDiarioId, partidaAperturaId };
}
