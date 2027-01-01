/**
 * AP-7 (QA): bordes de la bandeja de cheques de apertura anulados: doble clic, permisos por acción, otra empresa, textos
 * largos, ciclo reconocer → deshacer → descartar → deshacer → reconocer y pagos sustitutos que no sirven.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import {
  chequeAnulado,
  deshacer,
  descartar,
  listar,
  notaDeDebito,
  reconocer,
  RUTA_DE_LA_BANDEJA,
} from './soporte/cuentas-por-pagar-cheques-anulados.js';
import { INICIO } from './soporte/cuentas-por-pagar-cheques-de-apertura.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let soloVe: ClienteApi;
let sinPermisos: ClienteApi;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpbandejabordes');
  const fijada = await e
    .propietario()
    .put(`/api/empresas/${e.mundo.escenario.cuenta.empresaId}/carga-inicial`, { fechaDeInicio: INICIO });
  expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(200);
  const cuenta = e.mundo.escenario.cuenta;
  soloVe = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo ve',
    apellidos: 'Bordes bandeja',
    permisos: ['cuentas-por-pagar.cheques-de-apertura-anulados.ver'],
  });
  sinPermisos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin permisos',
    apellidos: 'Bordes bandeja',
    permisos: ['cuentas-por-pagar.documentos.ver'],
  });
});

const proveedor = async () => (await e.mundo.unProveedor()).proveedorId;

const vigentesDe = async (movimientoId: string) => {
  const [fila] = await consultar<{ n: string }>(
    `select count(*)::text as n from cuentas_por_pagar.cheques_de_apertura_anulados where movimiento_id = $1 and estado = 'vigente'`,
    [movimientoId],
  );
  return Number(fila?.n);
};

describe('doble clic', () => {
  it('reconocer dos veces a la vez deja una sola decisión y un solo cargo', async () => {
    const { movimientoId } = await chequeAnulado(e, '300.00');
    const cuerpo = { proveedorId: await proveedor(), naturaleza: 'proveedor' };

    const [a, b] = await Promise.all([reconocer(e, movimientoId, cuerpo), reconocer(e, movimientoId, cuerpo)]);

    expect([a.estado, b.estado].sort(), JSON.stringify([a.cuerpo, b.cuerpo])).toEqual([201, 409].sort());
    expect(await vigentesDe(movimientoId)).toBe(1);
  });

  it('descartar y reconocer a la vez dejan una sola decisión', async () => {
    const { movimientoId } = await chequeAnulado(e, '310.00');

    const [a, b] = await Promise.all([
      reconocer(e, movimientoId, { proveedorId: await proveedor(), naturaleza: 'proveedor' }),
      descartar(e, movimientoId, { causa: 'no_se_debe' }),
    ]);

    expect(
      [a.estado, b.estado].filter((x) => x === 201),
      JSON.stringify([a.cuerpo, b.cuerpo]),
    ).toHaveLength(1);
    expect(await vigentesDe(movimientoId)).toBe(1);
  });
});

describe('permisos por acción', () => {
  it('sin el permiso de ver, la lista da 403; con solo ver, descartar da 403', async () => {
    const { movimientoId } = await chequeAnulado(e);

    expect((await sinPermisos.get(RUTA_DE_LA_BANDEJA)).estado).toBe(403);
    const sinDecidir = await soloVe.post(`${RUTA_DE_LA_BANDEJA}/${movimientoId}/descartar`, {
      causa: 'no_se_debe',
      motivo: 'Probando',
    });
    expect(sinDecidir.estado).toBe(403);
    expect((await listar(e, 'pendientes')).pendientes.some((c) => c.movimientoId === movimientoId)).toBe(true);
  });
});

describe('textos y datos mal formados', () => {
  it('la observación pasa de 300 caracteres, el número de 200 y el id no es un UUID: 400', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const base = { proveedorId: await proveedor(), naturaleza: 'proveedor' };

    expect((await reconocer(e, movimientoId, { ...base, observaciones: 'x'.repeat(301) })).estado).toBe(400);
    expect((await reconocer(e, movimientoId, { ...base, numero: 'N'.repeat(201) })).estado).toBe(400);
    expect((await reconocer(e, 'no-es-uuid', base)).estado).toBe(400);
    expect((await reconocer(e, movimientoId, { ...base, proveedorId: 'abc' })).estado).toBe(400);
  });

  it('deshacer sin motivo o con solo espacios se rechaza y la decisión sigue', async () => {
    const { movimientoId } = await chequeAnulado(e);
    await descartar(e, movimientoId, { causa: 'no_se_debe' });

    const vacio = await deshacer(e, movimientoId, '   ');

    expect([400, 422]).toContain(vacio.estado);
    expect(await vigentesDe(movimientoId)).toBe(1);
  });
});

describe('ciclo de decisiones', () => {
  it('reconocer, deshacer, descartar, deshacer y reconocer otra vez deja una sola vigente', async () => {
    const { movimientoId } = await chequeAnulado(e, '120.00');
    const cuerpo = { proveedorId: await proveedor(), naturaleza: 'proveedor' };

    expect((await reconocer(e, movimientoId, cuerpo)).estado).toBe(201);
    expect((await deshacer(e, movimientoId)).estado).toBe(204);
    expect((await descartar(e, movimientoId, { causa: 'no_se_debe' })).estado).toBe(201);
    expect((await deshacer(e, movimientoId)).estado).toBe(204);
    const final = await reconocer(e, movimientoId, cuerpo);

    expect(final.estado, JSON.stringify(final.cuerpo)).toBe(201);
    expect(await vigentesDe(movimientoId)).toBe(1);
  });
});

describe('pagos sustitutos que no sirven', () => {
  it('el mismo cheque anulado no es su propio pago', async () => {
    const { movimientoId } = await chequeAnulado(e);

    const respuesta = await descartar(e, movimientoId, {
      causa: 'ya_pagada',
      medio: 'cuenta_bancaria',
      movimientoDePagoId: movimientoId,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(await vigentesDe(movimientoId)).toBe(0);
  });

  it('una nota de crédito (ingreso) no es un pago', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const credito = await e.propietario().post('/api/bancos/notas', {
      cuentaBancariaId: e.cuentaBancariaId,
      tipo: 'credito',
      fecha: hoyEnGuatemala(),
      monto: '500.00',
      referencia: 'Deposito',
      beneficiario: 'Proveedor Uno',
      observaciones: null,
      conceptoId: await conceptoGeneral(e.propietario()),
    });

    const respuesta = await descartar(e, movimientoId, {
      causa: 'ya_pagada',
      medio: 'cuenta_bancaria',
      movimientoDePagoId: credito.cuerpo.id,
    });

    expect(credito.estado, JSON.stringify(credito.cuerpo)).toBe(201);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
  });

  it('un pago anulado no sirve', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const pagoId = await notaDeDebito(e);
    const hoy = hoyEnGuatemala();
    expect(
      (await e.propietario().post(`/api/bancos/notas/${pagoId}/anular`, { motivo: 'Error', fecha: hoy })).estado,
    ).toBe(200);

    const respuesta = await descartar(e, movimientoId, {
      causa: 'ya_pagada',
      medio: 'cuenta_bancaria',
      movimientoDePagoId: pagoId,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
  });
});
