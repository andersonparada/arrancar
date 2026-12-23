/**
 * La causa del descarte cuando la contabilidad no puede hacer la partida en el momento (INV-5d, pruebas 15 y 16), y en
 * un ejercicio posterior al de la compra (19). Con la base real y saldos del mayor.
 */
import { describe, expect, it } from 'vitest';
import { descartar } from './soporte/escenario-de-causa-del-descarte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { comprarAntesDelInicio } from './soporte/escenario-de-puente-de-inventarios.js';
import { lineaDeInventario, registrarDocumento } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const CONTADA = 'saldos_iniciales';

/** Puente, transitoria, gasto, otros ingresos, IVA crédito y proveedores. */
const saldos = (h: EscenarioDeHechosDeInventarios) =>
  Promise.all((['puente', 'apertura', 'gasto', 'ingresos', 'iva', 'proveedores'] as const).map(h.saldo));

const TODO_CONTADO = [0, 80_000, 0, 0, 9_600, -89_600];

const reprocesar = async (h: EscenarioDeHechosDeInventarios) => {
  const respuesta = await h.propietario.post('/api/contabilidad/hechos/reprocesar', {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

async function comprarYDescartarContadas(h: EscenarioDeHechosDeInventarios): Promise<void> {
  const compra = await comprarAntesDelInicio(h.e, { conNota: true });
  await descartar(h, compra.lineaId, CONTADA);
  await descartar(h, compra.lineaDeLaNota!, CONTADA);
}

describe('partida que se hace después', () => {
  it('con Contabilidad apagada el descarte se guarda, y al activarla y procesar salen los montos', async () => {
    const h = await prepararHechosDeInventarios(entorno, 'causaapagada');
    const modulo = `/api/plataforma/cuentas/${h.e.cuenta.cuentaId}/modulos/contabilidad`;
    expect((await entorno.soporte.delete(modulo)).estado).toBeLessThan(300);

    await comprarYDescartarContadas(h);
    expect(await saldos(h)).toEqual([0, 0, 0, 0, 0, 0]);
    expect((await entorno.soporte.put(modulo)).estado).toBeLessThan(300);
    await reprocesar(h);

    expect(await saldos(h)).toEqual(TODO_CONTADO);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('sin el enlace de la transitoria los hechos esperan con error y el costo no va al gasto', async () => {
    const h = await prepararHechosDeInventarios(entorno, 'causasinenlace');
    await comoPropietario(
      `delete from contabilidad.enlaces where empresa_id = $1 and rol = 'apertura_por_regularizar'`,
      [h.e.cuenta.empresaId],
    );

    await comprarYDescartarContadas(h);

    expect(await h.hechosConError()).toHaveLength(2);
    expect(await saldos(h)).toEqual([80_000, 0, 0, 0, 9_600, -89_600]);
    await enlazar(h.propietario, 'apertura_por_regularizar', { cuentaId: h.cuentas.apertura });
    await reprocesar(h);
    expect(await saldos(h)).toEqual(TODO_CONTADO);
    await reprocesar(h);
    expect(await saldos(h)).toEqual(TODO_CONTADO);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('descartada en el ejercicio siguiente va a la transitoria y nada a otros ingresos', async () => {
    const h = await prepararHechosDeInventarios(entorno, 'causaejercicio', { inicioDeLaEmpresa: '2025-01-01' });
    const fechas = { fechaEmision: '2024-12-20', fechaRecepcion: '2024-12-20' };
    const factura = await registrarDocumento(h.e, { ...fechas, lineas: [lineaDeInventario(h.e)] });

    await descartar(h, factura.lineaIds[0]!, CONTADA);

    expect(await saldos(h)).toEqual([0, 100_000, 0, 0, 12_000, -112_000]);
    expect(await h.hechosConError()).toEqual([]);
  });
});
