/**
 * Cuentas por liquidar contabiliza (CT-11, V-2): entregar, asignar documentos, liquidar y reabrir un anticipo dejan sus
 * partidas, y lo que Cuentas por liquidar informa (lo por justificar y los documentos sin asignar) cuadra con el mayor.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  hallazgosDeLaCuenta,
  partidasDelOrigen,
  saldoDeLaCuenta,
} from './soporte/contabilidad-de-modulos.js';
import { RUTA_DE_ANTICIPOS, MODULOS_CON_CUENTAS_POR_LIQUIDAR } from './soporte/cuentas-por-liquidar-anticipos.js';
import { EscenarioDeGastos } from './soporte/cuentas-por-liquidar-gastos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY, type EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_PARTIDAS } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeGastos;
let libro: EscenarioDeDocumentos;
const cuentas = {} as Record<'banco' | 'anticipos' | 'sinAsignar' | 'perdidas', string>;

const enlazar = (rol: string, llave: string | null, cuentaId: string) => enlazarRol(libro, { rol, llave, cuentaId });

const liquidar = (anticipoId: string, cuerpo: Record<string, unknown>) =>
  e
    .propietario()
    .post(`${RUTA_DE_ANTICIPOS}/${anticipoId}/liquidar`, { devuelto: '0.00', noLiquidado: '0.00', ...cuerpo });

beforeAll(async () => {
  e = await EscenarioDeGastos.preparar(entorno, 'hechosanticipos', [
    ...MODULOS_CON_CUENTAS_POR_LIQUIDAR,
    'contabilidad',
  ]);
  libro = {
    cuenta: e.anticipos.cuenta,
    proveedorId: e.proveedorId,
    terceroId: '',
    conceptoId: e.anticipos.conceptoDeGastoId,
    combustibleId: '',
  };
  await fijarElInicioDeLaEmpresa(libro.cuenta, haceDias(30));
  await iniciarContabilidad(libro, haceDias(30));
  const cliente = e.propietario();
  cuentas.banco = await crearCuentaDeDetalle(cliente, { codigo: '1.4', nombre: 'Banco de anticipos' });
  cuentas.anticipos = await crearCuentaDeDetalle(cliente, { codigo: '1.5', nombre: 'Anticipos por liquidar' });
  cuentas.sinAsignar = await crearCuentaDeDetalle(cliente, { codigo: '1.6', nombre: 'Documentos por asignar' });
  cuentas.perdidas = await crearCuentaDeDetalle(cliente, { codigo: '2.2', nombre: 'Pérdidas', resultados: true });
  await enlazar('cuenta_bancaria', e.anticipos.cuentaBancariaId, cuentas.banco);
  await enlazar('anticipos_por_liquidar', null, cuentas.anticipos);
  await enlazar('documentos_por_asignar', null, cuentas.sinAsignar);
  await enlazar('perdidas_no_deducibles', null, cuentas.perdidas);
});

describe('un anticipo con una factura, su devolución y su reapertura', () => {
  let anticipoId: string;

  it('entregar saca el dinero del banco y lo deja por liquidar', async () => {
    anticipoId = await e.anticipo('20000.00');

    expect(await partidasDelOrigen('cuentas-por-liquidar.anticipos', anticipoId)).toBe(1);
    expect(await saldoDeLaCuenta(cuentas.anticipos)).toBe(2_000_000);
    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(-2_000_000);
  });

  it('asignar un documento baja lo por justificar y limpia «documentos por asignar»; la cuadratura no encuentra diferencias', async () => {
    const asignado = await e.registrar({ referenciaDeDestino: anticipoId });
    expect(asignado.estado, JSON.stringify(asignado.cuerpo)).toBe(201);
    await e.enLaBandeja();

    expect(await saldoDeLaCuenta(cuentas.anticipos)).toBe(2_000_000 - 112_000);
    expect(await saldoDeLaCuenta(cuentas.sinAsignar)).toBe(-112_000);
    const cliente = e.propietario();
    expect(await hallazgosDeLaCuenta(cliente, '1.5 Anticipos por liquidar')).toEqual([]);
    expect(await hallazgosDeLaCuenta(cliente, '1.6 Documentos por asignar')).toEqual([]);
  });

  it('liquidar con devolución regresa lo no gastado al banco y deja el anticipo en cero; reabrir lo deshace', async () => {
    const liquidado = await liquidar(anticipoId, { devuelto: '18880.00' });
    expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);

    expect(await partidasDelOrigen('cuentas-por-liquidar.liquidaciones', anticipoId)).toBe(1);
    expect(await saldoDeLaCuenta(cuentas.anticipos)).toBe(0);
    expect(await hallazgosDeLaCuenta(e.propietario(), '1.5 Anticipos por liquidar')).toEqual([]);

    const reabierto = await e
      .propietario()
      .post(`${RUTA_DE_ANTICIPOS}/${anticipoId}/reabrir`, { motivo: 'Faltaba una factura' });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(cuentas.anticipos)).toBe(2_000_000 - 112_000);
  });
});

describe('lo no liquidado', () => {
  it('con destino pérdida va a «pérdidas no deducibles»', async () => {
    const anticipoId = await e.anticipo('1000.00');

    const liquidado = await liquidar(anticipoId, {
      noLiquidado: '1000.00',
      destinoDeNoLiquidado: 'perdida',
      motivoDeNoLiquidado: 'No se recuperó',
    });
    expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);

    expect(await saldoDeLaCuenta(cuentas.perdidas)).toBe(100_000);
  });
});

describe('la cuadratura detecta lo que no explica el auxiliar', () => {
  it('una partida manual en la cuenta la descuadra y la revisión lo dice', async () => {
    const cliente = e.propietario();
    const manual = await cliente.post(RUTA_DE_PARTIDAS, {
      tipo: 'diario',
      fecha: HOY,
      glosa: 'Ajuste a mano',
      referenciaDeRespaldo: 'Hoja de trabajo del contador',
      lineas: [
        { cuentaId: cuentas.anticipos, debe: '100.00', haber: '0' },
        { cuentaId: cuentas.perdidas, debe: '0', haber: '100.00' },
      ],
    });
    expect(manual.estado, JSON.stringify(manual.cuerpo)).toBe(201);
    expect((await cliente.post(`${RUTA_DE_PARTIDAS}/${manual.cuerpo.id}/contabilizar`, {})).estado).toBe(200);

    const hallazgos = await hallazgosDeLaCuenta(cliente, '1.5 Anticipos por liquidar');

    expect(hallazgos).toHaveLength(1);
    expect(hallazgos[0]).toContain('Q 100.00');
  });
});
