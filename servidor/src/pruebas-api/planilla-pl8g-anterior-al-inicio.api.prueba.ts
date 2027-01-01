/**
 * PL-8g (§37.25, 5): anular por error un anticipo que recogió la apertura. Inicio de la contabilidad el 1 de junio,
 * entrega en mayo y corrección el 15 de julio.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  anularPorError,
  cerrarLaCarga,
  enlazarCuentas,
  entregarAnticipo,
  hechoDe,
  iniciarContabilidad,
  movimientosDeCaja,
  ok,
  otraPersona,
  prepararEmpresa,
  saldosDe,
  type Empresa,
} from './planilla-pl8g-correccion.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-07-15T18:00:00Z') });

const entorno = usarEntornoApi();
let empresa: Empresa;
const casos: { a: string; deA: string }[] = [];

beforeAll(async () => {
  empresa = await prepararEmpresa(entorno, 'anteriorinicio', '2026-01-01');
  for (let n = 0; n < 3; n += 1) {
    const a = await otraPersona(empresa);
    casos.push({ a, deA: await entregarAnticipo(empresa, a, { fecha: '2026-05-10' }) });
  }
  // La apertura se arma al iniciar, después de lo ya entregado.
  vi.setSystemTime(new Date('2026-07-15T18:30:00Z'));
  await cerrarLaCarga(empresa.cuenta);
  await iniciarContabilidad(empresa.cuenta, '2026-06-01', 'posterior');
  await enlazarCuentas(empresa);
  ok(await empresa.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar', {}));
});

const codigosDe = (cuerpo: { advertencias: { codigo: string }[] }) => cuerpo.advertencias.map(({ codigo }) => codigo);

describe('salió a otra persona', () => {
  it('hace la partida de A pasando por la caja y la de B, con la fecha de la corrección', async () => {
    const { a, deA } = casos[0]!;
    const b = await otraPersona(empresa);
    expect((await hechoDe('planilla.anticipo_pagado', deA))[0]!.estado).toBe('anterior_al_inicio');

    const respuesta = await anularPorError(empresa.cuenta.propietario, {
      descuentoId: deA,
      a: { trabajadorId: b, monto: '400.00', fecha: '2026-05-10' },
    });

    ok(respuesta);
    const deB = respuesta.cuerpo.corregidoEnDescuentoId as string;
    const movimientos = await movimientosDeCaja(empresa, [deA, deB]);
    expect(movimientos.map(({ fecha, centavos }) => [fecha, centavos]).sort()).toEqual([
      ['2026-07-15', -40_000],
      ['2026-07-15', 50_000],
    ]);
    const saldos = await saldosDe(empresa, [deA, deB], [a, b]);
    expect(saldos).toEqual({ porCobrar: [-50_000, 40_000], caja: 10_000, otrasCuentas: 0 });
    expect(codigosDe(respuesta.cuerpo)).toContain('anticipo_anterior_al_inicio');
    expect(respuesta.cuerpo.advertencias).toContainEqual(
      expect.objectContaining({ codigo: 'diferencia_en_caja', detalle: expect.stringContaining('la apertura') }),
    );
  });
});

describe('no salió', () => {
  it('queda un pendiente con su código, que el contador marca resuelto con motivo', async () => {
    const { deA } = casos[1]!;
    const { propietario } = empresa.cuenta;

    const respuesta = await anularPorError(propietario, { descuentoId: deA });

    ok(respuesta);
    expect(codigosDe(respuesta.cuerpo)).toContain('anticipo_anterior_al_inicio');
    expect(await movimientosDeCaja(empresa, [deA])).toEqual([]);
    const [hecho] = await hechoDe('planilla.anticipo_anulado', deA);
    expect(hecho).toMatchObject({ estado: 'con_error', codigo: 'anticipo_anterior_al_inicio_por_revisar' });
    expect(hecho!.detalle).toContain('es anterior al inicio de la contabilidad');
    expect(hecho!.detalle).toContain('Persona');

    const ruta = `/api/contabilidad/hechos/${hecho!.eventoId}/resolver`;
    const motivo = 'La apertura no incluyó este anticipo';
    const lector = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
      nombres: 'Solo',
      apellidos: 'Lee',
      permisos: ['contabilidad.hechos.ver'],
    });
    expect((await lector.post(ruta, { motivo })).estado).toBe(403);
    expect((await propietario.post(ruta, { motivo })).estado).toBe(204);
    expect((await hechoDe('planilla.anticipo_anulado', deA))[0]).toMatchObject({
      estado: 'sin_partida',
      detalle: `Resuelto a mano: ${motivo}`,
    });
    expect((await propietario.post(ruta, { motivo })).cuerpo.error.codigo).toBe('hecho_no_se_resuelve_a_mano');
  });
});

describe('un anticipo anterior al inicio registrado después de armar la apertura', () => {
  it('tiene partida y se reversa como siempre', async () => {
    vi.setSystemTime(new Date('2026-07-15T19:00:00Z'));
    const a = await otraPersona(empresa);
    const deA = await entregarAnticipo(empresa, a, { fecha: '2026-05-20' });

    ok(await anularPorError(empresa.cuenta.propietario, { descuentoId: deA }));

    const movimientos = await movimientosDeCaja(empresa, [deA]);
    expect(movimientos.map(({ fecha, centavos }) => [fecha, centavos])).toEqual([
      ['2026-06-01', -50_000],
      ['2026-07-15', 50_000],
    ]);
    expect((await hechoDe('planilla.anticipo_anulado', deA))[0]!.estado).toBe('contabilizado');
  });
});

describe('un anticipo registrado tarde, anulado y con la apertura armada otra vez', () => {
  async function armarOtraVez() {
    const { propietario } = empresa.cuenta;
    ok(await propietario.post(rutaDeCarga(empresa.cuenta, 'reabrir'), { motivo: 'Corregir la apertura' }));
    await cerrarLaCarga(empresa.cuenta);
    ok(await propietario.post('/api/contabilidad/hechos/reprocesar', {}));
  }

  it('no deja partida ni pendiente: el contador nunca lo puso en la suya', async () => {
    vi.setSystemTime(new Date('2026-07-15T20:00:00Z'));
    const [a, b, c] = [await otraPersona(empresa), await otraPersona(empresa), await otraPersona(empresa)];
    const deA = await entregarAnticipo(empresa, a, { fecha: '2026-05-20' });
    const deC = await entregarAnticipo(empresa, c, { fecha: '2026-05-20' });
    const correcto = { trabajadorId: b, monto: '400.00', fecha: '2026-05-20' };
    const { propietario } = empresa.cuenta;
    const aOtra = await anularPorError(propietario, { descuentoId: deA, a: correcto });
    ok(aOtra);
    ok(await anularPorError(propietario, { descuentoId: deC }));

    vi.setSystemTime(new Date('2026-07-15T21:00:00Z'));
    await armarOtraVez();

    const saldos = await saldosDe(empresa, [deA, deC], [a, c]);
    expect(saldos).toEqual({ porCobrar: [0, 0], caja: 0, otrasCuentas: 0 });
    for (const descuentoId of [deA, deC]) {
      expect((await hechoDe('planilla.anticipo_anulado', descuentoId))[0]!.estado).toBe('sin_partida');
    }
  });
});

describe('un anticipo registrado tarde y anulado con la carga inicial reabierta', () => {
  const aLas = (hora: string) => vi.setSystemTime(new Date(`2026-07-16T${hora}:00Z`));

  it('no asienta la caja contra lo que el contador nunca puso en su partida', async () => {
    const { propietario } = empresa.cuenta;
    aLas('18:00');
    const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
    const deA = await entregarAnticipo(empresa, a, { fecha: '2026-05-20' });

    aLas('19:00');
    ok(await propietario.post(rutaDeCarga(empresa.cuenta, 'reabrir'), { motivo: 'Corregir la apertura' }));
    aLas('20:00');
    const correcto = { trabajadorId: b, monto: '400.00', fecha: '2026-05-20' };
    ok(await anularPorError(propietario, { descuentoId: deA, a: correcto }));
    aLas('21:00');
    await cerrarLaCarga(empresa.cuenta);
    ok(await propietario.post('/api/contabilidad/hechos/reprocesar', {}));

    expect(await saldosDe(empresa, [deA], [a])).toEqual({ porCobrar: [0], caja: 0, otrasCuentas: 0 });
    expect((await hechoDe('planilla.anticipo_anulado', deA))[0]!.estado).toBe('sin_partida');
  });
});
