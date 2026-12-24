/** CT-ORI-n: un cambio de concepto espera al anterior del mismo movimiento que sigue sin contabilizar. */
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

const entorno = usarEntornoApi();
let escenario: EscenarioDeHechos;
let cuentaBancariaId = '';
const conceptos = { inicial: '', sinEnlace: '', final: '' };
const gastos = { inicial: '', sinEnlace: '', final: '' };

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
  conceptos.inicial = await conceptoGeneral(propietario());
  conceptos.sinEnlace = await crearConcepto('Fletes');
  conceptos.final = await crearConcepto('Papelería');
  cuentaBancariaId = await crearCuentaBancaria(propietario(), 'Cuenta de reclasificaciones');
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaId: banco });
  await enlazarConcepto('inicial');
  await enlazarConcepto('final');
});

/** Lo cargado menos lo abonado en cada cuenta de gasto, en las partidas del movimiento. */
async function saldosDelMovimiento(movimientoId: string): Promise<Record<string, number>> {
  const ruta = `${RUTA_DE_PARTIDAS}?origenModulo=bancos.movimientos&origenDocumentoId=${movimientoId}`;
  const saldos: Record<string, number> = { '2.2': 0, '2.3': 0, '2.4': 0 };
  for (const { id } of (await propietario().get(ruta)).cuerpo.elementos) {
    const { lineas } = (await propietario().get(`${RUTA_DE_PARTIDAS}/${id}`)).cuerpo;
    for (const { cuentaCodigo, debe, haber } of lineas)
      if (cuentaCodigo in saldos) saldos[cuentaCodigo]! += Number(debe) - Number(haber);
  }
  return saldos;
}

const reclasificar = (movimientoId: string, conceptoId: string) =>
  propietario().post('/api/bancos/notas/reclasificar', { movimientoIds: [movimientoId], conceptoId });

describe('dos cambios de concepto, el primero sin enlace', () => {
  it('el segundo espera y, al reprocesar, solo queda el último concepto', async () => {
    const nota = await propietario().post('/api/bancos/notas', {
      ...{ cuentaBancariaId, conceptoId: conceptos.inicial, tipo: 'debito', fecha: '2026-02-10' },
      ...{ monto: '100.00', referencia: 'Nota', beneficiario: null, observaciones: null },
    });
    const movimientoId = nota.cuerpo.id as string;

    expect((await reclasificar(movimientoId, conceptos.sinEnlace)).cuerpo).toMatchObject({ reclasificados: 1 });
    expect((await reclasificar(movimientoId, conceptos.final)).cuerpo).toMatchObject({ reclasificados: 1 });

    const conError = (await propietario().get(`${RUTA_DE_HECHOS}?estado=con_error`)).cuerpo.elementos;
    expect(conError.map((hecho: { errorCodigo: string }) => hecho.errorCodigo).toSorted()).toEqual([
      'falta_enlace',
      'reclasificacion_anterior_por_contabilizar',
    ]);
    expect(await saldosDelMovimiento(movimientoId)).toEqual({ '2.2': 100, '2.3': 0, '2.4': 0 });

    await enlazarConcepto('sinEnlace');
    const reproceso = await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});

    expect(reproceso.cuerpo).toMatchObject({ contabilizados: 2, conError: 0 });
    expect(await saldosDelMovimiento(movimientoId)).toEqual({ '2.2': 0, '2.3': 0, '2.4': 100 });
  });
});
