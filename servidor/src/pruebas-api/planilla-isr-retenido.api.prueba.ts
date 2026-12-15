import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import {
  MES,
  PERMISOS_DE_DECLARACIONES,
  RUTA_DE_DECLARACIONES,
  RUTA_DEL_ISR,
  afiliadoConSueldoMensual,
  eventosDelRegistro,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';

/** PL-10: el ISR retenido de marzo de 2026 (Q400 de una persona) se paga a la SAT una sola vez por mes. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let pagador: ClienteApi;
let sinMontos: ClienteApi;
let cuentaBancariaId: string;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'ISR retenido',
    usuario: 'propietarioisrretenido',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del ISR',
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar'],
  });
  pagador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Pagador',
    apellidos: 'Del ISR',
    permisos: [
      ...PERMISOS_DE_DECLARACIONES,
      'planilla.declaraciones.ver',
      'planilla.declaraciones.pagar',
      'planilla.declaraciones.anular',
    ],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'Del ISR',
    permisos: ['planilla.declaraciones.ver', 'planilla.declaraciones.pagar'],
  });
  await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: 3, numeroDeAfiliacion: '555003' }),
    aprobador,
  });
  cuentaBancariaId = (await cuentaConChequera(cuenta.propietario, 'Cuenta del ISR', '50000.00')).cuentaBancariaId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const pagar = (cliente: ClienteApi, cuerpo: Record<string, unknown> = {}) =>
  cliente.post(RUTA_DEL_ISR, { mes: MES, cuentaBancariaId, ...cuerpo });

describe('el ISR retenido del mes', () => {
  it('se calcula de las planillas aprobadas, sin cifras para quien no ve montos', async () => {
    const conMontos = await pagador.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`);
    const sin = await sinMontos.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`);
    const otroMes = await pagador.get(`${RUTA_DEL_ISR}/del-mes?mes=2026-01-01`);

    expect(conMontos.cuerpo).toEqual({ mes: MES, retenido: '400.00', pago: null, avisos: [] });
    expect(sin.cuerpo).toEqual({ mes: MES, retenido: null, pago: null, avisos: [] });
    expect(otroMes.cuerpo.retenido).toBe('0.00');
  });
});

describe('pagar el ISR retenido', () => {
  let pagoId: string;

  it('rechaza un mes sin retención, un mes mal escrito y a quien no ve montos', async () => {
    const sinRetencion = await pagar(pagador, { mes: '2026-01-01' });
    const mal = await pagar(pagador, { mes: '2026-03-10' });
    const sinPermiso = await pagar(sinMontos);

    expect(sinRetencion.cuerpo.error.codigo).toBe('isr_sin_retencion');
    expect(mal.cuerpo.error.codigo).toBe('mes_de_declaracion_invalido');
    expect(sinPermiso.estado).toBe(400);
    expect(sinPermiso.cuerpo.error.codigo).toBe('montos_sin_permiso');
  });

  it('paga el total con una nota de Bancos con su concepto y no deja pagar dos veces el mes', async () => {
    const pago = await pagar(pagador);
    const otra = await pagar(pagador);

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(pago.cuerpo).toMatchObject({ mes: MES, monto: '400.00', estado: 'vigente' });
    pagoId = pago.cuerpo.id;
    const [concepto] = await comoPropietario<{ clave: string }>(
      `select c.clave_de_sistema as clave from bancos.movimientos m
         join bancos.conceptos c on c.id = m.concepto_id where m.id = $1`,
      [pago.cuerpo.movimientoId],
    );
    expect(concepto?.clave).toBe('pago_de_isr_retenido');
    expect(otra.estado).toBe(422);
    expect(otra.cuerpo.error.codigo).toBe('isr_ya_pagado');
    expect((await pagador.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`)).cuerpo.pago).toMatchObject({ id: pagoId });
  });

  it('Bancos no anula esa nota; se anula desde Planilla y el mes se puede pagar otra vez', async () => {
    const lista = (await pagador.get(RUTA_DEL_ISR)).cuerpo as Array<{ id: string; movimientoId: string }>;
    const intento = await cuenta.propietario.post(`/api/bancos/notas/${lista[0]!.movimientoId}/anular`, {
      motivo: 'Intento desde Bancos',
      fecha: new Date().toISOString().slice(0, 10),
    });
    const anulado = await pagador.post(`${RUTA_DEL_ISR}/${pagoId}/anular`, { motivo: 'Se pagó con otra cuenta' });
    const otraVez = await pagar(pagador);

    expect(intento.cuerpo.error.codigo).toBe('movimiento_de_planilla');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(201);
    expect((await auditoriaDe(pagoId)).map(({ accion }) => accion)).toEqual(['pagar', 'anular']);
    expect(await eventosDelRegistro('pagoId', pagoId)).toEqual([
      'planilla.isr_retenido_pagado',
      'planilla.pago_de_isr_anulado',
    ]);
  });
});

describe('los avisos de lo pendiente', () => {
  it('sin planillas en el mes anterior a hoy no hay nada que avisar', async () => {
    const avisos = await pagador.get(`${RUTA_DE_DECLARACIONES}/avisos`);

    expect(avisos.estado).toBe(200);
    expect(avisos.cuerpo).toEqual([]);
  });
});
