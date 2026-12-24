/**
 * CT-ORI-b, C-1: la contabilidad empieza el 16 de marzo. La apertura llega hasta febrero, la cuota de marzo entera va en
 * su partida de fin de mes (queda una sola vez en el mayor) y los avisos del mes del inicio salen solo cuando toca.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, enlazarCostosManuales } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { baja } from './soporte/escenario-de-bajas-de-activos.js';
import { fijarFechaDeInicio, rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const INICIO = '2026-03-16';
const ACTIVOS = '/api/activos-fijos/activos';
const DEPRECIACION = '/api/activos-fijos/depreciacion';
const CONTABILIDAD = '/api/contabilidad';
const MITAD_DE_MES =
  'La contabilidad empieza a mitad de mes. La depreciación de 03/2026 completa se registrará al fin de ese mes; no la ' +
  'incluya en su partida de apertura.';
const entorno = usarEntornoApi();

interface Escenario {
  cuenta: CuentaDePrueba;
  acumulada: string;
  gasto: string;
}

const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

async function cerrarMes({ cuenta }: Escenario, mes: string): Promise<void> {
  const revision = await cuenta.propietario.get(`${DEPRECIACION}/${mes}/revision`);
  exigir(await cuenta.propietario.post(`${DEPRECIACION}/${mes}/cerrar`, { huella: revision.cuerpo.huella }));
}

/** Un vehículo de Q60,000.00 a 60 meses, sin residual, en uso desde enero y con su costo asentado en enero. */
async function comprarVehiculo({ cuenta }: Escenario, vehiculosId: string): Promise<string> {
  const { propietario } = cuenta;
  const creado = await propietario.post(ACTIVOS, datosDeActivo(vehiculosId, { fechaDeAdquisicion: '2026-01-05' }));
  exigir(creado, 201);
  const id = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: '2026-01-05',
    monto: '60000.00',
    documentoDeSoporte: 'Factura',
  };
  exigir(await propietario.post(`${ACTIVOS}/${id}/costos`, costo), 201);
  await comoPropietario(`update activos_fijos.costos set creado_en = '2026-01-05T12:00:00Z' where activo_id = $1`, [
    id,
  ]);
  exigir(await propietario.post(`${ACTIVOS}/${id}/poner-en-uso`, { fechaDeInicioDeUso: '2026-01-10' }));
  return id;
}

async function crearCuentasYEnlaces({ cuenta }: Escenario, vehiculosId: string) {
  const { propietario } = cuenta;
  for (const [codigo, nombre, tipo] of [
    ['1', 'Activo', 'balance'],
    ['2', 'Gastos', 'resultados'],
  ]) {
    const mayor = { codigo, nombre, tipo, esDeDetalle: false, naturaleza: 'deudora' };
    exigir(await propietario.post(`${CONTABILIDAD}/cuentas`, mayor), 201);
  }
  const balance = (codigo: string, nombre: string) => crearCuentaDeDetalle(propietario, { codigo, nombre });
  const deGasto = (codigo: string, nombre: string) =>
    crearCuentaDeDetalle(propietario, { codigo, nombre, resultados: true });
  const acumulada = await balance('1.1', 'Depreciación acumulada');
  const gasto = await deGasto('2.1', 'Depreciación');
  const enlaces: Array<[string, string | null, string]> = [
    ['activo_fijo', vehiculosId, await balance('1.2', 'Vehículos')],
    ['construcciones_en_curso', null, await balance('1.3', 'Construcciones en curso')],
    ['depreciacion_acumulada', vehiculosId, acumulada],
    ['puente_de_apertura', null, await balance('1.4', 'Puente de apertura')],
    [
      'puente_compras_de_activos',
      null,
      await crearCuentaDeDetalle(propietario, { codigo: '1.5', nombre: 'Puente de compras', rubro: 'otros_activos' }),
    ],
    ['gasto_de_depreciacion', null, gasto],
    ['perdida_en_baja_de_activos', null, await deGasto('2.2', 'Pérdida en bajas')],
  ];
  for (const [rol, llave, cuentaId] of enlaces)
    exigir(await propietario.put(`${CONTABILIDAD}/enlaces/${rol}`, { llave, cuentaId }));
  await enlazarCostosManuales(propietario);
  return { acumulada, gasto };
}

async function darDeAlta(usuario: string): Promise<{ escenario: Escenario; vehiculosId: string }> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: `Mitad de mes ${usuario}`,
    usuario,
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos', 'contabilidad'],
  });
  exigir(await fijarFechaDeInicio(cuenta, '2026-01-01'));
  return { escenario: { cuenta, acumulada: '', gasto: '' }, vehiculosId: await claseDe(cuenta, 'Vehículos') };
}

async function iniciarContabilidad(escenario: Escenario, vehiculosId: string): Promise<void> {
  const { propietario } = escenario.cuenta;
  exigir(await propietario.post(rutaDeCarga(escenario.cuenta, 'cerrar'), { motivo: 'Lista' }));
  const inicio = { fecha: INICIO, caso: 'posterior', mascara: '9.9.99.99' };
  exigir(await propietario.put(`${CONTABILIDAD}/inicio`, inicio));
  Object.assign(escenario, await crearCuentasYEnlaces(escenario, vehiculosId));
}

async function avisos({ cuenta }: Escenario, fecha = INICIO): Promise<string[]> {
  const vista = await cuenta.propietario.get(`${CONTABILIDAD}/inicio/vista-previa-de-aperturas?fecha=${fecha}`);
  exigir(vista);
  const modulo = vista.cuerpo.modulos.find((m: { modulo: string }) => m.modulo === 'activos-fijos');
  return modulo?.pendientes ?? [];
}

/** El saldo deudor de la cuenta en el mayor a la fecha, en centavos. */
async function saldoAl(cuentaId: string, fecha: string): Promise<number> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2`,
    [cuentaId, fecha],
  );
  return Number(fila!.saldo);
}

async function diferencias({ cuenta, acumulada }: Escenario, corte: string): Promise<unknown[]> {
  const respuesta = await cuenta.propietario.get(`${CONTABILIDAD}/reportes/cuadraturas?corte=${corte}`);
  exigir(respuesta);
  return (respuesta.cuerpo.diferencias as Array<{ cuentaId: string }>).filter((d) => d.cuentaId === acumulada);
}

describe('inicio el 16 de marzo con marzo ya cerrado en Activos fijos', () => {
  let escenario: Escenario;

  beforeAll(async () => {
    const alta = await darDeAlta('mitadcerrada');
    escenario = alta.escenario;
    await comprarVehiculo(escenario, alta.vehiculosId);
    for (const mes of ['2026-01-01', '2026-02-01', '2026-03-01']) await cerrarMes(escenario, mes);
    await iniciarContabilidad(escenario, alta.vehiculosId);
  });

  it('avisa la depreciación del mes completo, y no con día 1 ni sin nada que depreciar', async () => {
    expect(await avisos(escenario)).toEqual([MITAD_DE_MES]);
    expect(await avisos(escenario, '2026-03-01')).toEqual([]);
    expect(await avisos(escenario, '2025-12-16')).toEqual([]);
  });

  it('la cuota de marzo queda una sola vez en el mayor, que iguala al auxiliar', async () => {
    exigir(await escenario.cuenta.propietario.post(`${CONTABILIDAD}/inicio/aperturas`, null));
    // Los cierres se hicieron antes de iniciar: al reprocesar, enero y febrero quedan en la apertura y marzo lleva partida.
    exigir(await escenario.cuenta.propietario.post(`${CONTABILIDAD}/hechos/reprocesar`, {}));

    expect(await saldoAl(escenario.acumulada, INICIO)).toBe(-200_000);
    expect(await saldoAl(escenario.gasto, INICIO)).toBe(0);
    expect(await saldoAl(escenario.acumulada, '2026-03-31')).toBe(-300_000);
    expect(await saldoAl(escenario.gasto, '2026-03-31')).toBe(100_000);
    expect(await diferencias(escenario, INICIO)).toEqual([]);
    expect(await diferencias(escenario, '2026-03-31')).toEqual([]);
  });
});

describe('una baja del mes del inicio, antes de él, con cuota de ese mes', () => {
  let escenario: Escenario;

  beforeAll(async () => {
    const alta = await darDeAlta('mitadconbaja');
    escenario = alta.escenario;
    const { propietario } = escenario.cuenta;
    const regla = { nivel: 'empresa', valor: 'mes_siguiente', motivo: 'Cambio de la prueba' };
    exigir(await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId }), 200);
    exigir(await entorno.soporte.put('/api/configuracion/activos-fijos.depreciacion.primer_mes', regla), 204);
    await comprarVehiculo(escenario, alta.vehiculosId);
    const porBajar = await comprarVehiculo(escenario, alta.vehiculosId);
    for (const mes of ['2026-01-01', '2026-02-01']) await cerrarMes(escenario, mes);
    exigir(await propietario.post('/api/activos-fijos/bajas', baja(porBajar, { fecha: '2026-03-10' })), 201);
    await iniciarContabilidad(escenario, alta.vehiculosId);
  });

  it('avisa la baja con su monto, además del mes a mitad', async () => {
    expect(await avisos(escenario)).toEqual([
      MITAD_DE_MES,
      'Hay 1 activo dado de baja en el mes del inicio, antes de él, con depreciación de ese mes por Q 1,000.00. Al ' +
        'cerrar el mes, pida al contador que revise esa depreciación: el activo no está en la apertura.',
    ]);
  });

  it('no la avisa si el inicio es día 1 o la baja no es anterior al inicio', async () => {
    expect(await avisos(escenario, '2026-04-01')).toEqual([expect.stringContaining('no está cerrada')]);
    expect(await avisos(escenario, '2026-03-10')).not.toContainEqual(expect.stringContaining('dado de baja en el mes'));
  });
});
