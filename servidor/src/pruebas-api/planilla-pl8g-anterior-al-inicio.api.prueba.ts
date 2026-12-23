/**
 * PL-8g (§37.25, 5): anular por error un anticipo que recogió la apertura. Inicio de la contabilidad el 1 de junio,
 * entrega en mayo y corrección el 15 de julio.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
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
