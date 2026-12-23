/**
 * Las notas de crédito que la bandeja muestra solo para descartarlas (INV-5d, H-2 y prueba 30), medidas en el mayor: el
 * puente llega a cero. La de un flete repartido completo, las de una factura del sistema anterior y la recepción anulada.
 * Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { cambioDe, descartar } from './soporte/escenario-de-causa-del-descarte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { notaDelSistemaAnterior, notaMarcada } from './soporte/escenario-de-notas-de-la-causa.js';
import {
  lineaDeInventario,
  porRecibir,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  RUTA_COSTOS_ADICIONALES,
  RUTA_RECEPCIONES,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

const lineaDe = async (lineaId: string) => (await porRecibir(h.e)).find((linea) => linea.lineaId === lineaId);

/** Recibe completa la línea de una factura de Q1,000.00 de costo; devuelve el documento y el movimiento. */
async function recibirTodo(lineaId: string) {
  const renglon = renglonDeRecepcion(h.e, lineaId, { cantidad: '10', monto: '1000.00' });
  const respuesta = await recibir(h.e, [renglon], { fecha: HOY });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const [documento] = respuesta.cuerpo.documentos;
  return { documentoId: documento.id as string, entradaId: documento.renglones[0].movimientoId as string };
}

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'causanotas');
});

describe('flete repartido completo', () => {
  it('su nota deja el puente negativo y al descartarla llega a cero', async () => {
    const mercaderia = await registrarDocumento(h.e);
    const { entradaId } = await recibirTodo(mercaderia.lineaIds[0]!);
    const flete = await registrarDocumento(h.e, { lineas: [lineaDeInventario(h.e, '224.00')] });
    const reparto = await h.propietario.post(RUTA_COSTOS_ADICIONALES, {
      ...{ fecha: HOY, lineaId: flete.lineaIds[0], monto: '200.00', base: 'valor' },
      entradas: [{ movimientoDeEntradaId: entradaId }],
    });
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
    expect(await h.saldo('puente')).toBe(0);

    let lineaId = '';
    const alRegistrar = await cambioDe(h, async () => {
      lineaId = (await notaMarcada(h.e, flete.documentoId)).lineaIds[0]!;
    });
    expect(alRegistrar).toEqual([-10_000, 0, 0, 0]);
    expect(await lineaDe(lineaId)).toMatchObject({ facturaConRepartos: true, facturaPorRecibir: false });

    expect(await cambioDe(h, () => descartar(h, lineaId))).toEqual([10_000, 0, -10_000, 0]);
    expect(await h.saldo('puente')).toBe(0);
  });
});

describe('factura del sistema anterior', () => {
  it.each([
    { caso: 'sin causa', causa: undefined, cambio: [0, 0, -10_000] },
    { caso: 'con la casilla', causa: 'saldos_iniciales', cambio: [-10_000, 0, 0] },
  ])('su nota de un ejercicio anterior, $caso, deja el puente en cero', async ({ causa, cambio }) => {
    let lineaId = '';
    const alRegistrar = await cambioDe(h, async () => (lineaId = await notaDelSistemaAnterior(h.e, '2025-12-10')));
    expect(alRegistrar).toEqual([-10_000, 0, 0, 0]);
    expect(await lineaDe(lineaId)).toMatchObject({
      facturaConEntradas: false,
      facturaConRepartos: false,
      facturaPorRecibir: false,
    });

    expect(await cambioDe(h, () => descartar(h, lineaId, causa))).toEqual([10_000, ...cambio]);
    expect(await h.saldo('puente')).toBe(0);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('recepción anulada', () => {
  it('vuelve a esconder la nota porque la compra está otra vez por recibir', async () => {
    const antes = await h.saldo('puente');
    const factura = await registrarDocumento(h.e);
    const lineaDeLaNota = (await notaMarcada(h.e, factura.documentoId, '224.00')).lineaIds[0]!;
    expect(await lineaDe(lineaDeLaNota)).toBeUndefined();
    const recepcion = await recibirTodo(factura.lineaIds[0]!);
    expect(await lineaDe(lineaDeLaNota)).toMatchObject({ facturaConEntradas: true });
    expect((await h.saldo('puente')) - antes).toBe(-20_000);

    const anulada = await h.propietario.post(`${RUTA_RECEPCIONES}/${recepcion.documentoId}/anular`, {
      motivo: 'Prueba',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    expect(await lineaDe(lineaDeLaNota)).toBeUndefined();
    expect((await h.saldo('puente')) - antes).toBe(80_000);
  });
});

/**
 * La factura del sistema anterior siempre es anterior al inicio de la empresa y, por eso, al de la contabilidad: hoy su
 * nota va a otros ingresos aunque sea del mismo año. La respuesta del representante (INV-5d, punto 4) espera el gasto;
 * queda por confirmar con `contador-guatemala` junto con CT-ORI-k, como la prueba 9.
 */
describe('factura del sistema anterior del mismo año', () => {
  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, 'causanotasmismo', { inicioDeLaEmpresa: '2026-07-01' });
  });

  it('su nota sin causa deja el puente en cero y, hasta CT-ORI-k, va a otros ingresos', async () => {
    const lineaId = await notaDelSistemaAnterior(h.e, '2026-03-10');

    expect(await cambioDe(h, () => descartar(h, lineaId))).toEqual([10_000, 0, 0, -10_000]);
    expect(await h.saldo('puente')).toBe(0);
  });
});
