/**
 * PL-8g (§37.31, 2 y 3): corregir «a otra persona» deja las dos partidas o ninguna, también con el original con partida
 * o recogido por la apertura; y corregir antes del primer reproceso da lo mismo que corregir después.
 */
import { describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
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
const reprocesar = async ({ cuenta }: Empresa) =>
  ok(await cuenta.propietario.post('/api/contabilidad/hechos/reprocesar', {}));

/** Q500 registrados a A que en realidad recibió B, corregidos el 15 de julio. */
async function corregirAOtraPersona(empresa: Empresa, deA: string, fecha: string) {
  const b = await otraPersona(empresa);
  const respuesta = await anularPorError(empresa.cuenta.propietario, {
    descuentoId: deA,
    a: { trabajadorId: b, fecha },
  });
  ok(respuesta);
  return { b, deB: respuesta.cuerpo.corregidoEnDescuentoId as string };
}

const estados = async (deA: string, deB: string) => [
  (await hechoDe('planilla.anticipo_anulado', deA))[0]?.estado,
  (await hechoDe('planilla.anticipo_pagado', deB))[0]?.estado,
];
const fechasDe = async (empresa: Empresa, documentos: string[]) =>
  (await movimientosDeCaja(empresa, documentos)).map(({ fecha, centavos }) => [fecha, centavos]).sort();

describe('el original con partida y el enlace de la caja quitado después', () => {
  it('las dos se asientan con la caja del original, y enlazar otra cuenta y reprocesar no cambia nada', async () => {
    const empresa = await prepararEmpresa(entorno, 'dosconpartida', '2026-01-01');
    await iniciarContabilidad(empresa.cuenta, '2026-01-01', 'desde_la_carga');
    await enlazarCuentas(empresa);
    const a = await otraPersona(empresa);
    const deA = await entregarAnticipo(empresa, a, { fecha: '2026-07-02' });
    const { propietario } = empresa.cuenta;
    const roles = (await propietario.get('/api/contabilidad/enlaces')).cuerpo as Array<{
      rol: string;
      enlaces: { id: string }[];
    }>;
    const [deLaCaja] = roles.find(({ rol }) => rol === 'caja_general_de_planilla')!.enlaces;
    ok(await propietario.delete(`/api/contabilidad/enlaces/${deLaCaja!.id}`));

    const { b, deB } = await corregirAOtraPersona(empresa, deA, '2026-07-02');

    const revisar = async () => {
      expect(await estados(deA, deB)).toEqual(['contabilizado', 'contabilizado']);
      expect(await saldosDe(empresa, [deA, deB], [a, b])).toEqual({
        porCobrar: [0, 50_000],
        caja: -50_000,
        otrasCuentas: 0,
      });
      expect(await fechasDe(empresa, [deA, deB])).toEqual([
        ['2026-07-02', -50_000],
        ['2026-07-02', -50_000],
        ['2026-07-15', 50_000],
      ]);
    };
    await revisar();

    const otraCaja = await crearCuentaDeDetalle(propietario, { codigo: '1.3', nombre: 'Otra caja' });
    ok(
      await propietario.put('/api/contabilidad/enlaces/caja_general_de_planilla', { llave: null, cuentaId: otraCaja }),
    );
    await reprocesar(empresa);
    await revisar();
  });
});

interface Caso {
  a: string;
  deA: string;
}

/** Dos anticipos de mayo, apertura armada después y contabilidad desde el 1 de junio, sin reprocesar. */
async function conApertura(usuario: string) {
  const empresa = await prepararEmpresa(entorno, usuario, '2026-01-01');
  const casos: Caso[] = [];
  for (let n = 0; n < 2; n += 1) {
    const a = await otraPersona(empresa);
    casos.push({ a, deA: await entregarAnticipo(empresa, a, { fecha: '2026-05-10' }) });
  }
  vi.setSystemTime(new Date('2026-07-15T18:30:00Z'));
  await cerrarLaCarga(empresa.cuenta);
  await iniciarContabilidad(empresa.cuenta, '2026-06-01', 'posterior');
  return { empresa, casos };
}

/** La apertura ya trae los +Q500 de A; aquí solo se ven las partidas de la corrección. */
const CORREGIDO = { porCobrar: [-50_000, 50_000], caja: 0, otrasCuentas: 0 };

describe('el original que recogió la apertura', () => {
  it('sin el enlace no asienta ninguna y, al enlazar, quedan las dos el 15 de julio', async () => {
    const { empresa, casos } = await conApertura('dosconapertura');
    await reprocesar(empresa);
    const { a, deA } = casos[0]!;

    const { b, deB } = await corregirAOtraPersona(empresa, deA, '2026-05-10');

    expect(await estados(deA, deB)).toEqual(['con_error', 'con_error']);
    const sinEnlace = await comoPropietario(
      `select 1 from contabilidad.partidas where estado = 'contabilizada' and origen_documento_id = any($1::uuid[])`,
      [[deA, deB]],
    );
    expect(sinEnlace).toEqual([]);
    await enlazarCuentas(empresa);
    await reprocesar(empresa);
    expect(await saldosDe(empresa, [deA, deB], [a, b])).toEqual(CORREGIDO);
    expect(await fechasDe(empresa, [deA, deB])).toEqual([
      ['2026-07-15', -50_000],
      ['2026-07-15', 50_000],
    ]);
  });
});

describe('corregir antes del primer reproceso', () => {
  it('da lo mismo que corregir después, y reprocesar no cambia ni repite nada', async () => {
    vi.setSystemTime(new Date('2026-07-15T18:00:00Z'));
    const { empresa, casos } = await conApertura('antesdereprocesar');
    await enlazarCuentas(empresa);
    const [aOtra, noSalio] = casos as [Caso, Caso];

    const { b, deB } = await corregirAOtraPersona(empresa, aOtra.deA, '2026-05-10');
    ok(await anularPorError(empresa.cuenta.propietario, { descuentoId: noSalio.deA }));

    const revisar = async () => {
      expect(await saldosDe(empresa, [aOtra.deA, deB], [aOtra.a, b])).toEqual(CORREGIDO);
      expect(await movimientosDeCaja(empresa, [aOtra.deA, deB, noSalio.deA])).toHaveLength(2);
      expect((await hechoDe('planilla.anticipo_anulado', noSalio.deA))[0]).toMatchObject({
        estado: 'con_error',
        codigo: 'anticipo_anterior_al_inicio_por_revisar',
      });
    };
    await revisar();
    await reprocesar(empresa);
    await revisar();
  });
});
