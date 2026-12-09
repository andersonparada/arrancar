/**
 * MM-B1: lo que la migración 0043 agrega a Bancos para la multimoneda: la moneda de la cuenta, los equivalentes en
 * quetzales de los movimientos, el desglose y las transferencias, y las llaves que impiden cambiar la moneda de una
 * cuenta con movimientos. Las reglas de uso son de MM-B2.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { crearCuentaSinSaldo, restriccionDe } from './soporte/escenarios-de-apertura.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let conceptoId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Multimoneda B1',
    usuario: 'propietariomultiuno',
    modulos: ['bancos'],
  });
  conceptoId = await conceptoGeneral(cuenta.propietario);
});

/** Una cuenta sin movimientos, ya en la moneda pedida (la base solo exige que la moneda exista en el catálogo). */
async function cuentaEn(moneda: string): Promise<string> {
  const id = await crearCuentaSinSaldo(cuenta.propietario);
  await comoPropietario('update bancos.cuentas_bancarias set moneda = $2 where id = $1', [id, moneda]);
  return id;
}

/** Inserta un movimiento con las columnas de moneda que se pidan; el resto es fijo. */
function movimiento(cuentaId: string, extra: Record<string, unknown> = {}) {
  const fila = {
    empresa_id: cuenta.empresaId,
    cuenta_bancaria_id: cuentaId,
    tipo: 'debito',
    fecha: '2026-12-01',
    monto: '100.00',
    concepto_id: conceptoId,
    ...extra,
  };
  const columnas = Object.keys(fila);
  return restriccionDe(
    `insert into bancos.movimientos (${columnas.join(', ')}) values (${columnas.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(fila),
  );
}

describe('bancos.cuentas_bancarias.moneda', () => {
  it('nace en quetzales y solo acepta monedas del catálogo', async () => {
    const id = await crearCuentaSinSaldo(cuenta.propietario);
    const [fila] = await comoPropietario<{ moneda: string }>(
      'select moneda from bancos.cuentas_bancarias where id = $1',
      [id],
    );
    expect(fila!.moneda).toBe('GTQ');
    const mala = restriccionDe('update bancos.cuentas_bancarias set moneda = $2 where id = $1', [id, 'ZZZ']);
    expect(await mala).toBe('cuentas_bancarias_moneda_monedas_codigo_fk');
  });

  it('cambia mientras no tenga movimientos y después la llave compuesta lo impide', async () => {
    const id = await cuentaEn('USD');
    const cambiar = (moneda: string) =>
      restriccionDe('update bancos.cuentas_bancarias set moneda = $2 where id = $1', [id, moneda]);
    expect(await cambiar('GTQ')).toBeNull();
    expect(await movimiento(id)).toBeNull();
    expect(await cambiar('USD')).toBe('movimientos_cuenta_y_moneda_fk');
  });
});

describe('bancos.movimientos: moneda y equivalente', () => {
  it('en quetzales el equivalente se completa solo con el monto y el tipo es 1', async () => {
    const id = await crearCuentaSinSaldo(cuenta.propietario);
    expect(await movimiento(id)).toBeNull();
    const [fila] = await comoPropietario<{ moneda: string; tipo_de_cambio: string; monto_en_quetzales: string }>(
      'select moneda, tipo_de_cambio, monto_en_quetzales from bancos.movimientos where cuenta_bancaria_id = $1',
      [id],
    );
    expect(fila).toEqual({ moneda: 'GTQ', tipo_de_cambio: '1.00000000', monto_en_quetzales: '100.00' });
  });

  it('en quetzales no admite otro tipo, otro equivalente ni fecha del tipo', async () => {
    const id = await crearCuentaSinSaldo(cuenta.propietario);
    const malo = 'movimientos_quetzales_sin_cambio';
    expect(await movimiento(id, { tipo_de_cambio: '7.7', monto_en_quetzales: '770.00' })).toBe(malo);
    expect(await movimiento(id, { monto_en_quetzales: '99.00' })).toBe(malo);
    expect(await movimiento(id, { fecha_del_tipo_de_cambio: '2026-12-01' })).toBe(malo);
  });

  it('en dólares guarda el tipo y el equivalente que se le den, y no adivina el que falta', async () => {
    const id = await cuentaEn('USD');
    const extranjero = { moneda: 'USD', tipo_de_cambio: '7.70000000', monto_en_quetzales: '770.00' };
    expect(await movimiento(id, { ...extranjero, fecha_del_tipo_de_cambio: '2026-12-01' })).toBeNull();
    expect(await movimiento(id, { moneda: 'USD' })).toContain('monto_en_quetzales');
  });

  it('el tipo y el equivalente son positivos', async () => {
    const id = await cuentaEn('USD');
    const base = { moneda: 'USD', tipo_de_cambio: '7.7', monto_en_quetzales: '770.00' };
    const malo = 'movimientos_tipo_y_equivalente_positivos';
    expect(await movimiento(id, { ...base, tipo_de_cambio: '0' })).toBe(malo);
    expect(await movimiento(id, { ...base, monto_en_quetzales: '0' })).toBe(malo);
  });

  it('la moneda del movimiento es la de su cuenta', async () => {
    const id = await crearCuentaSinSaldo(cuenta.propietario);
    const otra = { moneda: 'USD', tipo_de_cambio: '7.7', monto_en_quetzales: '770.00' };
    expect(await movimiento(id, otra)).toBe('movimientos_cuenta_y_moneda_fk');
  });
});

describe('bancos.desglose_de_movimientos.monto_en_quetzales', () => {
  const desglose = (movimientoId: string, extra = '') =>
    restriccionDe(
      `insert into bancos.desglose_de_movimientos (empresa_id, movimiento_id, concepto_id, monto${extra ? ', monto_en_quetzales' : ''})
       values ($1, $2, $3, 100${extra ? `, ${extra}` : ''})`,
      [cuenta.empresaId, movimientoId, conceptoId],
    );
  const movimientoDe = async (cuentaId: string, extra: Record<string, unknown> = {}): Promise<string> => {
    await movimiento(cuentaId, extra);
    const [fila] = await comoPropietario<{ id: string }>(
      'select id from bancos.movimientos where cuenta_bancaria_id = $1',
      [cuentaId],
    );
    return fila!.id;
  };

  it('en un movimiento en quetzales se completa con el monto', async () => {
    const id = await movimientoDe(await crearCuentaSinSaldo(cuenta.propietario));
    expect(await desglose(id)).toBeNull();
    const [fila] = await comoPropietario<{ monto_en_quetzales: string }>(
      'select monto_en_quetzales from bancos.desglose_de_movimientos where movimiento_id = $1',
      [id],
    );
    expect(fila!.monto_en_quetzales).toBe('100.00');
  });

  it('en un movimiento extranjero hay que dar el reparto en quetzales', async () => {
    const extranjero = { moneda: 'USD', tipo_de_cambio: '7.7', monto_en_quetzales: '770.00' };
    const id = await movimientoDe(await cuentaEn('USD'), extranjero);
    expect(await desglose(id)).toContain('monto_en_quetzales');
    expect(await desglose(id, '770.00')).toBeNull();
  });
});

describe('bancos.transferencias: monedas, monto destino y diferencial', () => {
  const transferencia = (origen: string, destino: string, extra: Record<string, unknown> = {}) => {
    const fila = {
      empresa_id: cuenta.empresaId,
      cuenta_origen_id: origen,
      cuenta_destino_id: destino,
      fecha: '2026-12-01',
      monto: '770.00',
      ...extra,
    };
    const columnas = Object.keys(fila);
    return restriccionDe(
      `insert into bancos.transferencias (${columnas.join(', ')}) values (${columnas.map((_, i) => `$${i + 1}`).join(', ')})`,
      Object.values(fila),
    );
  };

  it('entre cuentas de la misma moneda el monto destino se completa con el monto y no hay diferencial', async () => {
    const origen = await crearCuentaSinSaldo(cuenta.propietario);
    const destino = await crearCuentaSinSaldo(cuenta.propietario);
    expect(await transferencia(origen, destino)).toBeNull();
    const [fila] = await comoPropietario<{ monto_destino: string; diferencial_en_quetzales: string }>(
      'select monto_destino, diferencial_en_quetzales from bancos.transferencias where cuenta_origen_id = $1',
      [origen],
    );
    expect(fila).toEqual({ monto_destino: '770.00', diferencial_en_quetzales: '0.00' });
    expect(await transferencia(origen, destino, { diferencial_en_quetzales: '1' })).toBe('transferencias_misma_moneda');
    expect(await transferencia(origen, destino, { monto_destino: '700' })).toBe('transferencias_misma_moneda');
  });

  it('entre monedas distintas lleva su monto destino y su diferencial, y no se adivina', async () => {
    const origen = await crearCuentaSinSaldo(cuenta.propietario);
    const destino = await cuentaEn('USD');
    const cruzada = { moneda_destino: 'USD', monto_destino: '100.00', diferencial_en_quetzales: '-5.50' };
    expect(await transferencia(origen, destino, cruzada)).toBeNull();
    expect(await transferencia(origen, destino, { moneda_destino: 'USD' })).toContain('monto_destino');
    expect(await transferencia(origen, destino, { ...cruzada, monto_destino: '0' })).toBe(
      'transferencias_monto_destino_positivo',
    );
  });

  it('la moneda de cada pata es la de su cuenta', async () => {
    const origen = await crearCuentaSinSaldo(cuenta.propietario);
    const destino = await crearCuentaSinSaldo(cuenta.propietario);
    const mala = { moneda_destino: 'USD', monto_destino: '100.00' };
    expect(await transferencia(origen, destino, mala)).toBe('transferencias_destino_y_moneda_fk');
    expect(await transferencia(origen, destino, { moneda_origen: 'USD', monto_destino: '1' })).toBe(
      'transferencias_origen_y_moneda_fk',
    );
  });
});

describe('migración 0043: lo que ya existía', () => {
  it('el relleno usa el monto como equivalente y deja todo en quetzales', async () => {
    const id = await crearCuentaSinSaldo(cuenta.propietario);
    await movimiento(id);
    const [fila] = await comoPropietario<{ otros: string }>(
      `select count(*) as otros from bancos.movimientos
       where cuenta_bancaria_id = $1 and (moneda <> 'GTQ' or tipo_de_cambio <> 1 or monto_en_quetzales <> monto)`,
      [id],
    );
    expect(fila!.otros).toBe('0');
  });
});
