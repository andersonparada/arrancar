/**
 * La bandeja «Por recibir» con la causa del descarte (INV-5d): qué se pregunta en cada línea y las notas de crédito que
 * antes ninguna pantalla mostraba. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  lineaDeInventario,
  porRecibir,
  prepararRecepciones,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  RUTA_COSTOS_ADICIONALES,
  RUTA_POR_RECIBIR,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const ANTERIOR = { fechaEmision: '2025-12-20', fechaRecepcion: '2025-12-20' };
let e: EscenarioDeRecepciones;

const lineaDe = async (lineaId: string) => (await porRecibir(e)).find((linea) => linea.lineaId === lineaId);

/** La nota de crédito marcada de una factura (o de ninguna del libro). */
const nota = async (documentoAfectadoId: string, cambios: Record<string, unknown> = {}) =>
  (
    await registrarDocumento(e, {
      ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId, lineas: [lineaDeInventario(e, '112.00')] },
      ...cambios,
    })
  ).lineaIds[0]!;

const descartar = async (lineaId: string, causa?: string) => {
  const cuerpo = { motivo: 'Gasto', ...(causa && { causa }) };
  const respuesta = await e.cuenta.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { avisos: string[] };
};

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'porrecibircausa');
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
});

describe('qué se pregunta en cada línea', () => {
  it('obligatoria en la anterior; en la posterior no se ofrece sin saldos iniciales, y por la API se acepta', async () => {
    const anterior = await registrarDocumento(e, ANTERIOR);
    const posterior = await registrarDocumento(e);

    expect(await lineaDe(anterior.lineaIds[0]!)).toMatchObject({
      preguntaDeCausa: 'obligatoria',
      facturaConEntradas: null,
      facturaConRepartos: null,
      facturaPorRecibir: null,
    });
    expect((await lineaDe(posterior.lineaIds[0]!))!.preguntaDeCausa).toBe('no_se_ofrece');
    const { avisos } = await descartar(posterior.lineaIds[0]!, 'saldos_iniciales');
    expect(avisos.join(' ')).toContain('no tiene saldos iniciales');
  });
});

describe('notas de crédito cuya factura no tiene entradas', () => {
  it('sale con la factura por recibir, y sigue al descartarla', async () => {
    const factura = await registrarDocumento(e);
    const lineaDeLaNota = await nota(factura.documentoId);
    expect(await lineaDe(lineaDeLaNota)).toMatchObject({ facturaConEntradas: false, facturaPorRecibir: true });

    await descartar(factura.lineaIds[0]!);

    expect(await lineaDe(lineaDeLaNota)).toMatchObject({
      facturaConEntradas: false,
      facturaConRepartos: false,
      facturaPorRecibir: false,
    });
  });

  it('sale la de una factura que nunca se marcó', async () => {
    const lineas = [lineaDeInventario(e, '1120.00', { esInventario: false })];
    const factura = await registrarDocumento(e, { lineas });

    expect(await lineaDe(await nota(factura.documentoId))).toBeDefined();
  });

  it('sale la de un flete repartido en parte, también con otra línea por recibir', async () => {
    const mercaderia = await registrarDocumento(e);
    const recepcion = await recibir(e, [
      renglonDeRecepcion(e, mercaderia.lineaIds[0]!, { cantidad: '10', monto: '1000.00' }),
    ]);
    const entradaId = recepcion.cuerpo.documentos[0].renglones[0].movimientoId as string;
    const flete = await registrarDocumento(e, {
      lineas: [lineaDeInventario(e, '224.00'), lineaDeInventario(e, '560.00')],
    });
    const lineaDeLaNota = await nota(flete.documentoId);
    expect(await lineaDe(lineaDeLaNota)).toMatchObject({ facturaConRepartos: false, facturaPorRecibir: true });

    const reparto = await e.cuenta.propietario.post(RUTA_COSTOS_ADICIONALES, {
      fecha: new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' }),
      lineaId: flete.lineaIds[0],
      monto: '50.00',
      base: 'valor',
      entradas: [{ movimientoDeEntradaId: entradaId }],
    });

    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
    expect(await lineaDe(lineaDeLaNota)).toMatchObject({
      facturaConEntradas: false,
      facturaConRepartos: true,
      facturaPorRecibir: true,
    });
  });
});
