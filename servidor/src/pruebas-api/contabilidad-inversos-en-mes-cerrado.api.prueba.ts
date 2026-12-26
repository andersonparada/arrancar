/**
 * PL-CHQ-b: un mes cerrado en Contabilidad no se toca en ningún módulo. Con `bancos.anulaciones.misma_fecha` el inverso
 * no toma la fecha de un original de un mes cerrado, y ningún inverso admite una fecha de ese mes. El cheque de Planilla
 * de un mes cerrado o conciliado lleva inverso y Bancos sigue cuadrando con el Mayor.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { cerrarEnero, iniciarEnero, inversoDe } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { fotografiarCortes } from './soporte/saldos-por-corte.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PAGOS, planillaAprobada } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de inversos en mes cerrado';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const EN_ENERO = '2026-01-20';
const MISMA_FECHA = '/api/configuracion/bancos.anulaciones.misma_fecha';
const MENSAJE = 'Enero de 2026 ya está cerrado en Contabilidad. Use una fecha de un mes abierto.';

let c: ContabilidadDePlanilla;
let cuentas: { cuentaBancariaId: string; banco: string };
let otraCuentaId: string;
let notaId: string;
let otraNotaId: string;
let transferenciaId: string;
let pagosConCheque: { id: string; movimientoId: string }[];

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await c.cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
};

const notaDeGasto = async () =>
  pedir('/api/bancos/notas', {
    cuentaBancariaId: c.cuentaBancariaId,
    tipo: 'debito',
    fecha: EN_ENERO,
    monto: '1000.00',
    referencia: 'Comisión',
    beneficiario: null,
    observaciones: null,
    conceptoId: await conceptoGeneral(c.cuenta.propietario),
  });

async function chequeDeSueldos(semana: number) {
  const { reciboId } = await planillaAprobada(c.cuenta, {
    escenario: c.escenario,
    semana,
    aprobador: c.aprobador,
  });
  const [pago] = await pedir(`${RUTA_DE_PAGOS}/cheques`, {
    cheques: [{ reciboId, chequeraId: c.chequeraId }],
    fecha: EN_ENERO,
  });
  return pago as { id: string; movimientoId: string };
}

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  c = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Inversos mes cerrado',
    usuario: 'inversoscerrado',
    ingreso: '2026-01-05',
  });
  cuentas = { cuentaBancariaId: c.cuentaBancariaId, banco: c.cuentas.banco };
  otraCuentaId = (await cuentaConChequera(c.cuenta.propietario, 'Segunda cuenta', '1000.00')).cuentaBancariaId;
  await c.enlazar('concepto_bancario', await conceptoGeneral(c.cuenta.propietario), c.cuentas.gasto);
  const segunda = await crearCuentaDeDetalle(c.cuenta.propietario, { codigo: '1.8', nombre: 'Segunda cuenta' });
  await c.enlazar('cuenta_bancaria', otraCuentaId, segunda);
  // Semanas del 5 y del 12 de enero de 2026: el cheque es de enero.
  pagosConCheque = [await chequeDeSueldos(-8), await chequeDeSueldos(-7)];
  notaId = (await notaDeGasto()).id;
  otraNotaId = (await notaDeGasto()).id;
  transferenciaId = (
    await pedir('/api/bancos/transferencias', {
      cuentaOrigenId: c.cuentaBancariaId,
      cuentaDestinoId: otraCuentaId,
      fecha: EN_ENERO,
      monto: '100.00',
      referencia: 'TR-1',
      observaciones: null,
    })
  ).id;
  const cierre = await cerrarMes(c.cuenta.propietario, 1, { motivo: 'Diferencias propias de la prueba' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: c.cuenta.empresaId });
});

async function conMismaFecha(accion: () => Promise<void>) {
  await entorno.soporte.put(MISMA_FECHA, { nivel: 'empresa', valor: true, motivo: 'Prueba' });
  try {
    await accion();
  } finally {
    await entorno.soporte.delete(`${MISMA_FECHA}?nivel=empresa&motivo=Prueba`);
  }
}

describe('un mes cerrado en Contabilidad y sin conciliar', () => {
  it.each([
    ['una nota', () => `/api/bancos/notas/${notaId}/anular`],
    ['una transferencia', () => `/api/bancos/transferencias/${transferenciaId}/anular`],
  ])('%s no admite una fecha del inverso en ese mes', async (_nombre, ruta) => {
    const respuesta = await c.cuenta.propietario.post(ruta(), { motivo: 'Error', fecha: '2026-01-31' });

    expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'inverso_en_periodo_contable_cerrado', mensaje: MENSAJE });
  });

  it('con misma_fecha, la nota y la transferencia toman la fecha escrita y no la del original', async () => {
    const comprobar = await fotografiarCortes(cuentas);

    await conMismaFecha(async () => {
      await pedir(`/api/bancos/notas/${otraNotaId}/anular`, { motivo: 'Error' });
      await pedir(`/api/bancos/transferencias/${transferenciaId}/anular`, { motivo: 'Error' });
    });

    expect((await inversoDe(otraNotaId))?.fecha).toBe(HOY);
    const [enero, , hoy] = await comprobar();
    expect(enero).toMatchObject({ bancos: 0 });
    expect(hoy).toMatchObject({ bancos: 110_000 });
  });

  it('el cheque de sueldos se anula con inverso de la fecha escrita y enero no cambia', async () => {
    const comprobar = await fotografiarCortes(cuentas);
    const [pago] = pagosConCheque;

    await pedir(`${RUTA_DE_PAGOS}/${pago!.id}/anular`, { motivo: 'Cheque perdido', fecha: HOY });

    expect((await inversoDe(pago!.movimientoId))?.fecha).toBe(HOY);
    const [enero] = await comprobar();
    expect(enero).toMatchObject({ bancos: 0 });
  });

  it('el cheque de sueldos de un mes conciliado también', async () => {
    const autoriza = await crearUsuarioConPermisos(entorno, c.cuenta, {
      nombres: 'Autoriza',
      apellidos: 'Enero',
      permisos: ['bancos.conciliaciones.ver', 'bancos.conciliaciones.autorizar'],
    });
    await cerrarEnero(c.cuenta.propietario, autoriza, await iniciarEnero(c.cuenta.propietario, c.cuentaBancariaId));
    const comprobar = await fotografiarCortes(cuentas);
    const pago = pagosConCheque[1]!;

    await pedir(`${RUTA_DE_PAGOS}/${pago.id}/anular`, { motivo: 'Nunca se cobró', fecha: '2026-02-10' });

    expect((await inversoDe(pago.movimientoId))?.fecha).toBe('2026-02-10');
    const [enero] = await comprobar();
    expect(enero).toMatchObject({ bancos: 0 });
  });
});
