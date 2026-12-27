/**
 * El resto de una compra que nunca llegó (INV-5f), medido en el mayor: el puente queda en cero con cada causa y con la
 * nota de crédito, y devolverlo lo deshace. Con la base real y la contabilidad desde el 1 de enero de 2026.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { anularDocumento, documentoDeLaLinea } from './soporte/escenario-de-causa-del-descarte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
  type NombreDeCuenta,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { comprarAntesDelInicio, saldosDeInventarios } from './soporte/escenario-de-puente-de-inventarios.js';
import {
  recibir,
  renglonDeRecepcion,
  RUTA_COSTOS_ADICIONALES,
  RUTA_RECEPCIONES,
} from './soporte/escenario-de-recepciones.js';
import { comprarYRecibir, descartarResto, devolverResto, notaDe, pedirResto } from './soporte/escenario-de-restos.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

// Sin cuenta propia para «sin soporte», ese resto va a las pérdidas no deducibles.
const CUENTAS: NombreDeCuenta[] = ['puente', 'inventario', 'gasto', 'apertura', 'noDeducible'];
const cambioDe = (trabajo: () => Promise<unknown>) => h.cambios(CUENTAS, trabajo);
const NADA = [0, 0, 0, 0, 0];
const hoy = () => new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' });
const anular = (ruta: string) => h.propietario.post(`${ruta}/anular`, { motivo: 'Prueba' });

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'restos');
});

describe('F1: la nota de lo que nunca llegó', () => {
  it('con marca no lleva asiento: el puente queda en cero y el inventario a su costo', async () => {
    const total = await cambioDe(async () => {
      const compra = await comprarYRecibir(h.e);
      const nota = await notaDe(h.e, compra.lineaId);
      const despues = await cambioDe(() =>
        descartarResto(h.e, compra.lineaId, { causa: 'nota_de_credito', lineaCompensadaId: nota.lineaId }),
      );
      expect(despues).toEqual(NADA);
    });

    expect(total).toEqual([0, 80_000, 0, 0, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it.each([
    { caso: 'sin recibir nada, nota por el total', recibido: null, total: '1120.00', monto: '1000.00', marcada: true },
    { caso: 'nota sin marca', recibido: '800.00', total: '224.00', monto: '200.00', marcada: false },
    { caso: 'nota menor que el resto', recibido: '800.00', total: '112.00', monto: '100.00', marcada: true },
  ])('$caso: el puente queda con lo que falta por resolver', async ({ recibido, total, monto, marcada }) => {
    let restoId = '';
    const cambios = await cambioDe(async () => {
      const compra = await comprarYRecibir(h.e, recibido);
      const nota = await notaDe(h.e, compra.lineaId, { total, marcada });
      const datos = { causa: 'nota_de_credito', monto, lineaCompensadaId: nota.lineaId };
      ({ restoId } = await descartarResto(h.e, compra.lineaId, datos));
    });
    // Con la nota menor, lo que ella no cubre sigue en el puente, a la vista.
    const pendiente = monto === '100.00' ? 10_000 : 0;
    const inventario = recibido === null ? 0 : 80_000;

    expect(cambios).toEqual([pendiente, inventario, 0, 0, 0]);
    await devolverResto(h.e, restoId);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('las demás causas', () => {
  it.each([
    { causa: 'gasto', esperado: [-20_000, 0, 20_000, 0, 0] },
    { causa: 'saldos_iniciales', esperado: [-20_000, 0, 0, 20_000, 0] },
    { causa: 'sin_soporte', esperado: [-20_000, 0, 0, 0, 20_000] },
  ])('$causa saca el resto del puente y devolverlo lo deshace', async ({ causa, esperado }) => {
    const compra = await comprarYRecibir(h.e);
    let restoId = '';

    const descartado = await cambioDe(async () => ({ restoId } = await descartarResto(h.e, compra.lineaId, { causa })));
    const devuelto = await cambioDe(() => devolverResto(h.e, restoId));

    expect(descartado).toEqual(esperado);
    expect(devuelto).toEqual(esperado.map((monto) => 0 - monto));
    expect(await h.hechosConError()).toEqual([]);
  });

  it('F4: la merma normal no es un resto, es costo de lo recibido y deja el puente en cero', async () => {
    const cambios = await cambioDe(async () => {
      const compra = await comprarYRecibir(h.e);
      const respuesta = await h.propietario.post(RUTA_COSTOS_ADICIONALES, {
        ...{ fecha: hoy(), lineaId: compra.lineaId, soporte: null, monto: '200.00', base: 'valor' },
        entradas: [{ movimientoDeEntradaId: compra.entradaId, parte: null }],
      });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    });

    expect(cambios).toEqual([0, 100_000, 0, 0, 0]);
  });
});

describe('varios restos y notas mayores', () => {
  it('dos restos de causas distintas: se devuelve el primero y se vuelve a descartar con otra causa', async () => {
    const cambios = await cambioDe(async () => {
      const compra = await comprarYRecibir(h.e);
      const primero = await descartarResto(h.e, compra.lineaId, { causa: 'gasto', monto: '150.00' });
      await descartarResto(h.e, compra.lineaId, { causa: 'saldos_iniciales', monto: '50.00' });
      await devolverResto(h.e, primero.restoId);
      await descartarResto(h.e, compra.lineaId, { causa: 'saldos_iniciales', monto: '150.00' });
    });

    expect(cambios).toEqual([0, 80_000, 0, 20_000, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('con una nota mayor que el resto, lo que le sobra a la nota sigue a la vista en el puente', async () => {
    const cambios = await cambioDe(async () => {
      const compra = await comprarYRecibir(h.e);
      const nota = await notaDe(h.e, compra.lineaId, { total: '336.00' });
      const datos = { causa: 'nota_de_credito', monto: '200.00', lineaCompensadaId: nota.lineaId };
      await descartarResto(h.e, compra.lineaId, datos);
    });

    expect(cambios).toEqual([-10_000, 80_000, 0, 0, 0]);
  });
});

describe('la partida que se hace después', () => {
  it('con Contabilidad apagada el resto se guarda, y al activarla y procesar sale del puente', async () => {
    const otra = await prepararHechosDeInventarios(entorno, 'restosapagada');
    const modulo = `/api/plataforma/cuentas/${otra.e.cuenta.cuentaId}/modulos/contabilidad`;
    expect((await entorno.soporte.delete(modulo)).estado).toBeLessThan(300);
    const compra = await comprarYRecibir(otra.e);
    await descartarResto(otra.e, compra.lineaId, { causa: 'gasto' });

    expect((await entorno.soporte.put(modulo)).estado).toBeLessThan(300);
    expect((await otra.propietario.post('/api/contabilidad/hechos/reprocesar', {})).estado).toBeLessThan(300);

    expect(await Promise.all(['puente', 'gasto'].map((c) => otra.saldo(c as NombreDeCuenta)))).toEqual([0, 20_000]);
    expect(await otra.hechosConError()).toEqual([]);
  });
});

describe('volver sobre lo descartado', () => {
  it('descartar, devolver y recibirlo deja el puente en cero', async () => {
    const cambios = await cambioDe(async () => {
      const compra = await comprarYRecibir(h.e);
      const { restoId } = await descartarResto(h.e, compra.lineaId, { causa: 'gasto' });
      await devolverResto(h.e, restoId);
      const resto = await recibir(h.e, [renglonDeRecepcion(h.e, compra.lineaId, { cantidad: '2', monto: '200.00' })]);
      expect(resto.estado, JSON.stringify(resto.cuerpo)).toBe(201);
    });

    expect(cambios).toEqual([0, 100_000, 0, 0, 0]);
  });

  it('para anular la compra se devuelve antes el resto; al final no queda ningún saldo', async () => {
    const cambios = await cambioDe(async () => {
      const compra = await comprarYRecibir(h.e);
      const { restoId } = await descartarResto(h.e, compra.lineaId, { causa: 'saldos_iniciales' });
      expect((await anular(`${RUTA_RECEPCIONES}/${compra.recepcionId}`)).estado).toBe(200);
      const rechazo = await h.propietario.post(`/api/libro-de-compras/documentos/${compra.documentoId}/anular`, {
        ...{ causa: 'error_de_captura', motivo: 'Prueba' },
      });
      expect(rechazo.cuerpo.error.codigo).toBe('documento_con_restos');
      expect(rechazo.cuerpo.error.mensaje).toContain('Descartadas');
      await devolverResto(h.e, restoId);
      await anularDocumento(h.propietario, compra.documentoId);
    });

    expect(cambios).toEqual(NADA);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('la compra anterior al inicio con su resto también se anula sin dejar saldo en la transitoria', async () => {
    const cambios = await cambioDe(async () => {
      const { lineaId } = await comprarAntesDelInicio(h.e);
      const respuesta = await recibir(h.e, [renglonDeRecepcion(h.e, lineaId, { cantidad: '8', monto: '800.00' })]);
      const [recepcion] = respuesta.cuerpo.documentos;
      const { restoId } = await descartarResto(h.e, lineaId, { causa: 'saldos_iniciales' });
      await anular(`${RUTA_RECEPCIONES}/${recepcion.id}`);
      await devolverResto(h.e, restoId);
      await anularDocumento(h.propietario, await documentoDeLaLinea(lineaId));
    });

    expect(cambios).toEqual(NADA);
  });
});

describe('el puente a una fecha', () => {
  it('antes del descarte todavía tiene el resto', async () => {
    const compra = await comprarYRecibir(h.e);
    const ayer = new Date(Date.now() - 86_400_000).toLocaleDateString('sv', { timeZone: 'America/Guatemala' });
    const puente = async (fecha: string) => saldosDeInventarios(h, { fecha, proposito: 'cuadratura' });
    const antes = [await puente(ayer), await puente(hoy())];

    await descartarResto(h.e, compra.lineaId, { causa: 'gasto' });

    expect(await puente(ayer)).toEqual(antes[0]);
    expect(await puente(hoy())).not.toEqual(antes[1]);
    expect((await pedirResto(h.e, compra.lineaId, { causa: 'gasto', monto: '0.01' })).cuerpo.error.codigo).toBe(
      'linea_sobrerrecibida',
    );
  });
});

describe('F5: una empresa sin crédito fiscal', () => {
  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, 'restossincredito', {
      antesDeIniciar: (e) =>
        configurarEmpresa(e.cuenta, { regimenIva: 'pequeno_contribuyente', agenteDeRetencionIva: 'ninguno' }),
    });
  });

  it('el resto lleva al gasto el costo completo, con su IVA', async () => {
    const compra = await comprarYRecibir(h.e, '896.00');

    const cambios = await cambioDe(() => descartarResto(h.e, compra.lineaId, { causa: 'gasto', monto: '224.00' }));

    expect(cambios).toEqual([-22_400, 0, 22_400, 0, 0]);
  });
});
