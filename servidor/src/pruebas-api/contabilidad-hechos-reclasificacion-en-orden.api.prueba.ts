/** CT-ORI-n: un cambio de concepto espera al anterior, o a la corrección, del mismo movimiento que sigue sin contabilizar. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_HECHOS,
  RUTA_DE_PARTIDAS,
  enlazarRol,
  prepararEscenarioDeHechos,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
// Sus datos tienen fechas de 2026.
relojDeLaAplicacionEn();
let escenario: EscenarioDeHechos;
let cuentaBancariaId = '';
const conceptos = { inicial: '', sinEnlace: '', final: '', otro: '' };
const gastos = { inicial: '', sinEnlace: '', final: '', otro: '' };

const propietario = () => escenario.cuenta.propietario;

async function crearCuenta(codigo: string, nombre: string, resultados = true): Promise<string> {
  const creada = await propietario().post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora' },
    tipo: resultados ? 'resultados' : 'balance',
    rubro: resultados ? 'gastos_de_administracion' : 'efectivo',
    claseDeFlujo: resultados ? 'operacion' : 'efectivo',
  });
  return creada.cuerpo.id as string;
}

async function crearConcepto(nombre: string): Promise<string> {
  const creado = await propietario().post('/api/bancos/conceptos', {
    ...{ nombre, aplicaA: 'ambos', actividadDeFlujo: 'operacion', grupoDeFlujo: null, activo: true },
    ...{ esCargoBancario: false, pideDatosDeIntereses: false, admiteFactura: false },
  });
  return creado.cuerpo.id as string;
}

const enlazarConcepto = (llave: keyof typeof conceptos) =>
  enlazarRol(escenario, { rol: 'concepto_bancario', llave: conceptos[llave], cuentaId: gastos[llave] });

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'reclasificaorden');
  const banco = await crearCuenta('1.4', 'Banco', false);
  gastos.inicial = await crearCuenta('2.2', 'Gastos bancarios');
  gastos.sinEnlace = await crearCuenta('2.3', 'Fletes');
  gastos.final = await crearCuenta('2.4', 'Papelería');
  gastos.otro = await crearCuenta('2.5', 'Limpieza');
  conceptos.inicial = await conceptoGeneral(propietario());
  conceptos.sinEnlace = await crearConcepto('Fletes');
  conceptos.final = await crearConcepto('Papelería');
  conceptos.otro = await crearConcepto('Limpieza');
  cuentaBancariaId = await crearCuentaBancaria(propietario(), 'Cuenta de reclasificaciones');
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaId: banco });
  await enlazarConcepto('inicial');
  await enlazarConcepto('final');
});

/** Lo cargado menos lo abonado en cada cuenta de gasto, en las partidas vivas del movimiento. */
async function saldosDelMovimiento(movimientoId: string): Promise<Record<string, number>> {
  const ruta = `${RUTA_DE_PARTIDAS}?origenModulo=bancos.movimientos&origenDocumentoId=${movimientoId}`;
  const saldos: Record<string, number> = { '2.2': 0, '2.3': 0, '2.4': 0, '2.5': 0 };
  for (const { id } of (await propietario().get(ruta)).cuerpo.elementos) {
    const { estado, lineas } = (await propietario().get(`${RUTA_DE_PARTIDAS}/${id}`)).cuerpo;
    // La corrección anula la partida que reemplaza: esa ya no suma.
    if (estado === 'anulada') continue;
    for (const { cuentaCodigo, debe, haber } of lineas)
      if (cuentaCodigo in saldos) saldos[cuentaCodigo]! += Number(debe) - Number(haber);
  }
  return saldos;
}

const reclasificar = (movimientoId: string, conceptoId: string) =>
  propietario().post('/api/bancos/notas/reclasificar', { movimientoIds: [movimientoId], conceptoId });

const datosDeLaNota = (conceptoId: string) => ({
  ...{ cuentaBancariaId, conceptoId, tipo: 'debito', fecha: '2026-02-10' },
  ...{ monto: '100.00', referencia: 'Nota', beneficiario: null, observaciones: null },
});

async function crearNota(): Promise<string> {
  const nota = await propietario().post('/api/bancos/notas', datosDeLaNota(conceptos.inicial));
  return nota.cuerpo.id as string;
}

const corregir = (movimientoId: string, conceptoId: string) =>
  propietario().put(`/api/bancos/notas/${movimientoId}`, datosDeLaNota(conceptoId));

const reprocesar = () => propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});

describe('dos cambios de concepto, el primero sin enlace', () => {
  it('el segundo espera y, al reprocesar, solo queda el último concepto', async () => {
    const movimientoId = await crearNota();

    expect((await reclasificar(movimientoId, conceptos.sinEnlace)).cuerpo).toMatchObject({ reclasificados: 1 });
    expect((await reclasificar(movimientoId, conceptos.final)).cuerpo).toMatchObject({ reclasificados: 1 });

    const conError = (await propietario().get(`${RUTA_DE_HECHOS}?estado=con_error`)).cuerpo.elementos;
    expect(conError.map((hecho: { errorCodigo: string }) => hecho.errorCodigo).toSorted()).toEqual([
      'falta_enlace',
      'reclasificacion_anterior_por_contabilizar',
    ]);
    expect(await saldosDelMovimiento(movimientoId)).toEqual({ '2.2': 100, '2.3': 0, '2.4': 0, '2.5': 0 });

    await enlazarConcepto('sinEnlace');
    const reproceso = await reprocesar();

    expect(reproceso.cuerpo).toMatchObject({ contabilizados: 2, conError: 0 });
    expect(await saldosDelMovimiento(movimientoId)).toEqual({ '2.2': 0, '2.3': 0, '2.4': 100, '2.5': 0 });
  });
});

describe('un cambio de concepto y una corrección de la misma nota', () => {
  it('la corrección sin enlace detiene al cambio, y al reprocesar solo queda el último concepto', async () => {
    const movimientoId = await crearNota();

    expect((await corregir(movimientoId, conceptos.otro)).estado).toBe(200);
    expect((await reclasificar(movimientoId, conceptos.final)).cuerpo).toMatchObject({ reclasificados: 1 });
    expect(await saldosDelMovimiento(movimientoId)).toEqual({ '2.2': 100, '2.3': 0, '2.4': 0, '2.5': 0 });

    await enlazarConcepto('otro');
    expect((await reprocesar()).cuerpo).toMatchObject({ contabilizados: 2, conError: 0 });
    expect(await saldosDelMovimiento(movimientoId)).toEqual({ '2.2': 0, '2.3': 0, '2.4': 100, '2.5': 0 });
  });

  it('la corrección posterior deja sin partida al cambio viejo que quedó con error', async () => {
    const sinCuenta = await crearConcepto('Seguros');
    const movimientoId = await crearNota();

    expect((await reclasificar(movimientoId, sinCuenta)).cuerpo).toMatchObject({ reclasificados: 1 });
    expect((await corregir(movimientoId, conceptos.final)).estado).toBe(200);
    await enlazarRol(escenario, { rol: 'concepto_bancario', llave: sinCuenta, cuentaId: gastos.otro });

    expect((await reprocesar()).cuerpo).toMatchObject({ sinPartida: 1, conError: 0 });
    expect(await saldosDelMovimiento(movimientoId)).toEqual({ '2.2': 0, '2.3': 0, '2.4': 100, '2.5': 0 });
  });
});

describe('regenerar el mes de una nota corregida y reclasificada después (CT-ORI-u)', () => {
  it('rehace la corrección y el cambio de concepto del mes posterior', async () => {
    const movimientoId = await crearNota();
    const datos = { ...datosDeLaNota(conceptos.inicial), monto: '80.00' };
    expect((await propietario().put(`/api/bancos/notas/${movimientoId}`, datos)).estado).toBe(200);
    expect((await reclasificar(movimientoId, conceptos.final)).cuerpo).toMatchObject({ reclasificados: 1 });
    const antes = await saldosDelMovimiento(movimientoId);

    const regenerado = await propietario().post('/api/contabilidad/periodos/2026/2/regenerar', {});

    expect(regenerado.cuerpo).toMatchObject({ reproceso: { conError: 0 } });
    expect(antes).toEqual({ '2.2': 0, '2.3': 0, '2.4': 80, '2.5': 0 });
    expect(await saldosDelMovimiento(movimientoId)).toEqual(antes);
  });
});
