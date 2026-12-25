/**
 * Repartos de la bolsa común (CU-6): la propuesta por superficie útil y días, lo no absorbido a gasto, el reparto de
 * cierre, el saldo de la bolsa, la corrección manual (con su auditoría), la anulación y los permisos de costos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { auditoriaDe } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { sinIdentificadores } from './soporte/sin-identificadores.js';

const RUTA = '/api/cultivos/repartos';
const MES = '2026-03-01';
const FECHA_DEL_COSTO = '2026-03-10';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let contador = 0;

const propietario = () => propietarioDe(e);
const propuesta = (localidadId: string, mes = MES) =>
  propietario().get(`${RUTA}/propuesta?localidadId=${localidadId}&mes=${mes}`);
const suma = (filas: Array<{ monto: string }>) =>
  filas.reduce((total, fila) => total + Math.round(Number(fila.monto) * 100), 0);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'repartos');
});

/** Una factura de Q1,000.00 de costo, fechada en marzo, asignada a la bolsa de la localidad o a un ciclo. */
async function asignar(destino: { localidadId?: string; cicloId?: string }, monto: string): Promise<string> {
  const { lineaId } = await registrarFactura(e, { fechaEmision: FECHA_DEL_COSTO, fechaRecepcion: FECHA_DEL_COSTO });
  const cuerpo = cuerpoDeAsignacion(e, {
    origen: 'linea_de_compra',
    origenId: lineaId,
    monto,
    cicloId: null,
    ...destino,
  });
  const creada = await propietario().post(RUTA_DE_ASIGNACIONES, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/** Una localidad nueva con un ciclo de media manzana en una parcela de una manzana (con un costo, ya en curso). */
async function fincaNueva() {
  contador += 1;
  const localidadId = await crearLocalidadDePrueba(propietario(), `REP-${contador}`);
  const escenario = { ...e.siembras, localidadId };
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `RP-${contador}`, uso: 'cultivo_anual' });
  const ciclo = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `REP-C${contador}`, fechaDeSiembraPlaneada: '2026-02-01' }),
  );
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  const cicloId = ciclo.cuerpo.id as string;
  await asignar({ cicloId }, '100');
  return { localidadId, cicloId };
}

const cuerpoDeReparto = (localidadId: string, cambios: Record<string, unknown> = {}) => ({
  localidadId,
  mes: MES,
  rubroId: e.rubroId,
  ...cambios,
});

describe('la propuesta', () => {
  it('calcula sin guardar: el saldo de la bolsa, lo que recibe el ciclo y lo no sembrado a gasto', async () => {
    const { localidadId, cicloId } = await fincaNueva();
    await asignar({ localidadId }, '1000');

    const respuesta = await propuesta(localidadId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const { cuerpo } = respuesta;
    expect(cuerpo).toMatchObject({
      saldoDeLaBolsa: '1000.00',
      monto: '1000.00',
      base: 'superficie_util_por_dias',
      fecha: '2026-03-31',
    });
    expect(cuerpo.lineas).toEqual([expect.objectContaining({ cicloId })]);
    expect(suma(cuerpo.lineas) + Math.round(Number(cuerpo.montoNoAbsorbido) * 100)).toBe(100_000);
    // Media manzana de una: un poco menos de la mitad cae en el ciclo y el resto se va a gasto.
    expect(Number(cuerpo.lineas[0].monto)).toBeGreaterThan(499);
    expect(Number(cuerpo.lineas[0].monto)).toBeLessThan(501);
    expect((await propietario().get(RUTA)).cuerpo).toEqual([]);
  });

  it('con la bolsa vacía va vacía y un mes que no es el primer día es un error', async () => {
    const { localidadId } = await fincaNueva();

    expect((await propuesta(localidadId)).cuerpo).toMatchObject({ monto: '0.00', lineas: [] });
    expect((await propuesta(localidadId, '2026-03-15')).estado).toBe(400);
  });
});

describe('registrar un reparto', () => {
  it('carga al ciclo su parte, deja la fila del auxiliar, vacía la bolsa y no se repite el mes', async () => {
    const { localidadId, cicloId } = await fincaNueva();
    await asignar({ localidadId }, '1000');

    const creado = await propietario().post(RUTA, cuerpoDeReparto(localidadId));

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo).toMatchObject({ estado: 'vigente', monto: '1000.00', mes: MES, fecha: '2026-03-31' });
    const costos = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    expect(costos.filas.filter((fila: { origen: string }) => fila.origen === 'reparto')).toHaveLength(1);
    expect((await propuesta(localidadId)).cuerpo.saldoDeLaBolsa).toBe('0.00');
    const otra = await propietario().post(RUTA, cuerpoDeReparto(localidadId));
    expect(otra.cuerpo.error.codigo).toBe('reparto_repetido');
  });

  it('no reparte más que el saldo ni repite el reparto del mes', async () => {
    const { localidadId } = await fincaNueva();
    await asignar({ localidadId }, '300');

    const demasiado = await propietario().post(RUTA, cuerpoDeReparto(localidadId, { monto: '300.01' }));
    const parcial = await propietario().post(RUTA, cuerpoDeReparto(localidadId, { monto: '100' }));
    const repetido = await propietario().post(RUTA, cuerpoDeReparto(localidadId, { monto: '50' }));

    expect(demasiado.estado).toBe(422);
    expect(demasiado.cuerpo.error).toMatchObject({ codigo: 'bolsa_sin_saldo' });
    expect(sinIdentificadores(demasiado.cuerpo)).not.toMatch(/300/);
    expect(parcial.estado).toBe(201);
    expect(repetido.cuerpo.error.codigo).toBe('reparto_repetido');
  });

  it('dos repartos a la vez del mismo mes no pasan los dos', async () => {
    const { localidadId } = await fincaNueva();
    await asignar({ localidadId }, '500');

    const respuestas = await Promise.all([
      propietario().post(RUTA, cuerpoDeReparto(localidadId, { monto: '300' })),
      propietario().post(RUTA, cuerpoDeReparto(localidadId, { monto: '300' })),
    ]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
  });

  it('corregir las líneas a mano deja la propuesta y lo confirmado en la auditoría', async () => {
    const { localidadId, cicloId } = await fincaNueva();
    await asignar({ localidadId }, '1000');

    const creado = await propietario().post(
      RUTA,
      cuerpoDeReparto(localidadId, { lineas: [{ cicloId, monto: '900.00' }] }),
    );

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo).toMatchObject({ base: 'manual', montoNoAbsorbido: '100.00' });
    expect((await auditoriaDe(creado.cuerpo.id)).map((a) => a.accion)).toEqual(['corregir']);
  });

  it('el reparto de cierre manda todo el saldo a gasto, solo en diciembre y una vez', async () => {
    const { localidadId } = await fincaNueva();
    await asignar({ localidadId }, '400');

    const noEsDiciembre = await propietario().post(RUTA, cuerpoDeReparto(localidadId, { deCierre: true }));
    const cierre = await propietario().post(RUTA, cuerpoDeReparto(localidadId, { mes: '2026-12-01', deCierre: true }));

    expect(noEsDiciembre.cuerpo.error.codigo).toBe('reparto_invalido');
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(201);
    expect(cierre.cuerpo).toMatchObject({ deCierre: true, monto: '400.00', montoNoAbsorbido: '400.00', lineas: [] });
    expect((await propuesta(localidadId, '2026-12-01')).cuerpo.saldoDeLaBolsa).toBe('0.00');
  });
});

describe('anular un reparto', () => {
  it('devuelve el saldo a la bolsa, agrega la fila contraria, audita y deja repartir otra vez', async () => {
    const { localidadId, cicloId } = await fincaNueva();
    await asignar({ localidadId }, '1000');
    const creado = await propietario().post(RUTA, cuerpoDeReparto(localidadId));

    const anulado = await propietario().post(`${RUTA}/${creado.cuerpo.id}/anular`, { motivo: 'Mes equivocado' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Mes equivocado' });
    const filas = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas.filter(
      (fila: { origen: string }) => fila.origen === 'reparto',
    );
    expect(filas.map((f: { esReversa: boolean }) => f.esReversa)).toEqual([false, true]);
    expect((await auditoriaDe(creado.cuerpo.id)).map((a) => a.accion)).toEqual(['anular']);
    expect((await propuesta(localidadId)).cuerpo.saldoDeLaBolsa).toBe('1000.00');
    expect((await propietario().post(RUTA, cuerpoDeReparto(localidadId))).estado).toBe(201);
    expect(
      (await propietario().post(`${RUTA}/${creado.cuerpo.id}/anular`, { motivo: 'Otra vez' })).cuerpo.error.codigo,
    ).toBe('reparto_ya_anulado');
  });

  it('lo asignado a la bolsa que ya se repartió no se anula mientras el reparto siga', async () => {
    const { localidadId } = await fincaNueva();
    const asignacionId = await asignar({ localidadId }, '1000');
    const creado = await propietario().post(RUTA, cuerpoDeReparto(localidadId));

    const rechazo = await propietario().post(`${RUTA_DE_ASIGNACIONES}/${asignacionId}/anular`, { motivo: 'Error' });
    await propietario().post(`${RUTA}/${creado.cuerpo.id}/anular`, { motivo: 'Primero el reparto' });
    const despues = await propietario().post(`${RUTA_DE_ASIGNACIONES}/${asignacionId}/anular`, { motivo: 'Error' });

    expect(rechazo.estado).toBe(422);
    expect(rechazo.cuerpo.error.codigo).toBe('bolsa_sin_saldo');
    expect(despues.estado).toBe(200);
  });
});

describe('casos de borde de la bolsa', () => {
  it('no se anula lo asignado a la bolsa si hay un reparto de ese mes aunque el saldo total alcance', async () => {
    const { localidadId } = await fincaNueva();
    const primera = await asignar({ localidadId }, '1000');
    await asignar({ localidadId }, '1000');
    const creado = await propietario().post(RUTA, cuerpoDeReparto(localidadId, { monto: '1000' }));
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);

    const rechazo = await propietario().post(`${RUTA_DE_ASIGNACIONES}/${primera}/anular`, { motivo: 'Error' });

    expect(rechazo.estado).toBe(422);
    expect(rechazo.cuerpo.error.codigo).toBe('bolsa_sin_saldo');
  });

  it('una localidad sin parcelas sembrables manda todo a gasto sin error', async () => {
    const localidadId = await crearLocalidadDePrueba(propietario(), 'REP-SP');
    await asignar({ localidadId }, '1000');

    const creado = await propietario().post(RUTA, cuerpoDeReparto(localidadId));

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo).toMatchObject({ lineas: [], montoNoAbsorbido: '1000.00' });
  });
});

describe('permisos', () => {
  let sinCostos: ClienteApi;
  let sinPermiso: ClienteApi;

  beforeAll(async () => {
    const cuenta = e.siembras.cuenta;
    const repartos = ['ver', 'crear', 'anular'].map((accion) => `cultivos.repartos.${accion}`);
    sinCostos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sincostos',
      apellidos: 'Reparto',
      permisos: repartos,
    });
    sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sinreparto',
      apellidos: 'Permiso',
      permisos: ['cultivos.costos.ver'],
    });
  });

  it('sin cultivos.costos.ver el dinero de los repartos es 403', async () => {
    const { localidadId } = await fincaNueva();
    await asignar({ localidadId }, '100');
    const creado = await propietario().post(RUTA, cuerpoDeReparto(localidadId));

    const respuestas = await Promise.all([
      sinCostos.get(RUTA),
      sinCostos.get(`${RUTA}/${creado.cuerpo.id}`),
      sinCostos.get(`${RUTA}/propuesta?localidadId=${localidadId}&mes=${MES}`),
      sinCostos.post(RUTA, cuerpoDeReparto(localidadId, { mes: '2026-04-01' })),
      sinCostos.post(`${RUTA}/${creado.cuerpo.id}/anular`, { motivo: 'x' }),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403, 403, 403]);
    expect(respuestas[0]?.cuerpo.error.codigo).toBe('sin_permiso_de_costos');
  });

  it('sin el permiso del módulo cada ruta es 403', async () => {
    const respuestas = await Promise.all([
      sinPermiso.get(RUTA),
      sinPermiso.post(RUTA, cuerpoDeReparto(crypto.randomUUID())),
      sinPermiso.post(`${RUTA}/${crypto.randomUUID()}/anular`, { motivo: 'x' }),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403]);
  });
});
