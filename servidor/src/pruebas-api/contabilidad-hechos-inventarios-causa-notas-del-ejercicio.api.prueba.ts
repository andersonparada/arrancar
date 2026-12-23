/**
 * A dónde va la nota de crédito según el ejercicio de su factura, con la contabilidad iniciada a mitad de año (INV-5d,
 * pruebas 49 a 53): la del mismo año rebaja el gasto y la de un año anterior va a otros ingresos. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { cambioDe, descartar, devolver } from './soporte/escenario-de-causa-del-descarte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { notaDelSistemaAnterior } from './soporte/escenario-de-notas-de-la-causa.js';
import { cerrarLaCarga } from './soporte/escenario-de-puente-de-inventarios.js';
import { lineaDeInventario, registrarDocumento } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const SIN_MARCA = { esInventario: false };

describe('contabilidad e inicio de la empresa desde julio', () => {
  let h: EscenarioDeHechosDeInventarios;
  let notaDelMismoAno = '';

  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, 'causanotasmismo', { inicioDeLaEmpresa: '2026-07-01' });
  });

  it('49: la nota marcada del mismo año, descartada sin causa, rebaja el gasto y deja el puente en cero', async () => {
    notaDelMismoAno = await notaDelSistemaAnterior(h.e, '2026-03-10');

    expect(await cambioDe(h, () => descartar(h, notaDelMismoAno))).toEqual([10_000, 0, -10_000, 0]);
    expect(await h.saldo('puente')).toBe(0);
  });

  it('50: devuelta a la bandeja, sale del gasto y vuelve al puente', async () => {
    await devolver(h, notaDelMismoAno);

    expect([await h.saldo('puente'), await h.saldo('gasto'), await h.saldo('ingresos')]).toEqual([-10_000, 0, 0]);
  });

  it('51: la nota sin marca del mismo año rebaja el gasto al registrarse', async () => {
    const registrar = () => notaDelSistemaAnterior(h.e, '2026-03-10', SIN_MARCA);

    expect(await cambioDe(h, registrar)).toEqual([0, 0, -10_000, 0]);
  });

  it('53: la nota de un año anterior va a otros ingresos, con marca y sin ella', async () => {
    let marcada = '';
    const alRegistrar = await cambioDe(h, async () => (marcada = await notaDelSistemaAnterior(h.e, '2025-12-10')));
    expect(alRegistrar).toEqual([-10_000, 0, 0, 0]);
    expect(await cambioDe(h, () => descartar(h, marcada))).toEqual([10_000, 0, 0, -10_000]);

    const registrar = () => notaDelSistemaAnterior(h.e, '2025-12-10', SIN_MARCA);

    expect(await cambioDe(h, registrar)).toEqual([0, 0, 0, -10_000]);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('empresa desde enero y contabilidad desde julio', () => {
  it('52: la nota de julio de una factura de marzo recogida por la apertura rebaja el gasto', async () => {
    let facturaId = '';
    const h = await prepararHechosDeInventarios(entorno, 'causanotasapertura', {
      inicio: { fecha: '2026-07-01', caso: 'posterior' },
      // Registrada antes de iniciar la contabilidad: no lleva partida propia, su gasto entra con la apertura.
      antesDeIniciar: async (e) => {
        const enMarzo = { fechaEmision: '2026-03-10', fechaRecepcion: '2026-03-10' };
        const lineas = [lineaDeInventario(e, '1120.00', SIN_MARCA)];
        ({ documentoId: facturaId } = await registrarDocumento(e, { ...enMarzo, lineas }));
        await cerrarLaCarga(e);
      },
    });
    const registrar = () =>
      registrarDocumento(h.e, {
        ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: facturaId },
        ...{ fechaEmision: '2026-07-10', fechaRecepcion: '2026-07-10' },
        lineas: [lineaDeInventario(h.e, '112.00', SIN_MARCA)],
      });

    expect(await cambioDe(h, registrar)).toEqual([0, 0, -10_000, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });
});
