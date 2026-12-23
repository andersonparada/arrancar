/**
 * AP-4: descartar la deuda de un cheque de apertura anulado con sus cuatro causas: no se debe, prescrita (fecha elegida),
 * pagada antes del corte (proveedor y naturaleza) y ya pagada (pago sustituto de Bancos o documento de otro módulo), y deshacer.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import {
  chequeAnulado,
  chequeEmitido,
  deshacer,
  descartar,
  FECHA_DEL_INVERSO,
  listar,
  notaDeDebito,
  origenDelMovimiento,
  RUTA_DE_LA_BANDEJA,
} from './soporte/cuentas-por-pagar-cheques-anulados.js';
import { INICIO } from './soporte/cuentas-por-pagar-cheques-de-apertura.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
import { ligarPosfechadoComoPropietario } from './soporte/posfechados-de-apertura.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
const eventos: Array<Record<string, any>> = [];
const eventoDe = (movimientoId: string) => eventos.find((evento) => evento.movimientoId === movimientoId);

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpbandejadescartar');
  const fijada = await e
    .propietario()
    .put(`/api/empresas/${e.mundo.escenario.cuenta.empresaId}/carga-inicial`, { fechaDeInicio: INICIO });
  expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(200);
  busEventos.suscribir('cuentas-por-pagar.cheque_de_apertura_anulado_decidido', async (datos) => {
    eventos.push(datos as unknown as Record<string, any>);
  });
});

afterAll(() => {
  eventos.length = 0;
});

describe('no se debe y prescrita', () => {
  it('no_se_debe usa la fecha del inverso y publica la causa', async () => {
    const { movimientoId } = await chequeAnulado(e, '300.00');

    const respuesta = await descartar(e, movimientoId, { causa: 'no_se_debe' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      decision: 'descartada',
      causaDeDescarte: 'no_se_debe',
      fecha: FECHA_DEL_INVERSO,
      naturaleza: null,
      documentoId: null,
    });
    expect(eventoDe(movimientoId)).toMatchObject({ decision: 'descartada', causa: 'no_se_debe', montoCentavos: 30000 });
  });

  it('prescrita usa la fecha que elige el usuario, no antes del inverso ni futura', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const antes = await descartar(e, movimientoId, { causa: 'prescrita', fecha: haceDias(11) });
    const futura = await descartar(e, movimientoId, { causa: 'prescrita', fecha: haceDias(-1) });
    const sinFecha = await descartar(e, movimientoId, { causa: 'prescrita' });

    const valida = await descartar(e, movimientoId, { causa: 'prescrita', fecha: haceDias(5) });

    expect(antes.cuerpo.error.codigo).toBe('fecha_de_prescripcion_invalida');
    expect(futura.cuerpo.error.codigo).toBe('fecha_de_prescripcion_invalida');
    expect(sinFecha.estado).toBe(400);
    expect(valida.estado, JSON.stringify(valida.cuerpo)).toBe(201);
    expect(valida.cuerpo.fecha).toBe(haceDias(5));
  });

  it('el motivo es obligatorio y no pasa de 300 caracteres', async () => {
    const { movimientoId } = await chequeAnulado(e);

    expect((await descartar(e, movimientoId, { causa: 'no_se_debe', motivo: '  ' })).estado).toBe(400);
    expect((await descartar(e, movimientoId, { causa: 'no_se_debe', motivo: 'x'.repeat(301) })).estado).toBe(400);
  });
});

describe('pagada antes del corte', () => {
  it('pide proveedor y naturaleza y los lleva al evento', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const proveedor = await e.mundo.unProveedor();
    const sinNaturaleza = await descartar(e, movimientoId, {
      causa: 'pagada_antes_del_corte',
      proveedorId: proveedor.proveedorId,
    });

    const respuesta = await descartar(e, movimientoId, {
      causa: 'pagada_antes_del_corte',
      proveedorId: proveedor.proveedorId,
      naturaleza: 'acreedor_vario',
    });

    expect(sinNaturaleza.estado).toBe(400);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ fecha: FECHA_DEL_INVERSO, naturaleza: 'acreedor_vario' });
    expect(eventoDe(movimientoId)).toMatchObject({
      causa: 'pagada_antes_del_corte',
      proveedorId: proveedor.proveedorId,
      naturaleza: 'acreedor_vario',
    });
  });
});

describe('ya pagada con un pago de Bancos', () => {
  it('liga el movimiento con el concepto pago_a_proveedor, toma su fecha y avisa del monto distinto', async () => {
    const { movimientoId } = await chequeAnulado(e, '500.00');
    const pagoId = await notaDeDebito(e, '450.00');

    const respuesta = await descartar(e, movimientoId, {
      causa: 'ya_pagada',
      medio: 'cuenta_bancaria',
      movimientoDePagoId: pagoId,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ medioDePago: 'cuenta_bancaria', movimientoDePagoId: pagoId, fecha: HOY });
    expect(respuesta.cuerpo.avisos).toHaveLength(1);
    expect(await origenDelMovimiento(pagoId)).toMatchObject({
      modulo_de_origen: 'cuentas-por-pagar',
      documento_de_origen_id: respuesta.cuerpo.id,
      concepto: 'pago_a_proveedor',
    });
    expect(eventoDe(movimientoId)).toMatchObject({ medio: 'cuenta_bancaria', movimientoDePagoId: pagoId, fecha: HOY });
  });

  it('un movimiento con origen o el mismo pago para dos decisiones se rechaza', async () => {
    const conOrigen = await notaDeDebito(e);
    await ligarPosfechadoComoPropietario(conOrigen);
    const usado = await notaDeDebito(e);
    const uno = await chequeAnulado(e);
    const dos = await chequeAnulado(e);
    const cuerpo = (movimientoDePagoId: string) => ({
      causa: 'ya_pagada',
      medio: 'cuenta_bancaria',
      movimientoDePagoId,
    });

    const rechazado = await descartar(e, uno.movimientoId, cuerpo(conOrigen));
    await descartar(e, uno.movimientoId, cuerpo(usado));
    const repetido = await descartar(e, dos.movimientoId, cuerpo(usado));

    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error.codigo).toBe('pago_sustituto_con_origen');
    expect(repetido.estado).toBe(422);
    expect((await listar(e, 'pendientes')).pendientes.some((c) => c.movimientoId === dos.movimientoId)).toBe(true);
  });

  it('Bancos no anula el pago ligado mientras la decisión exista', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const pagoId = await notaDeDebito(e);
    await descartar(e, movimientoId, { causa: 'ya_pagada', medio: 'cuenta_bancaria', movimientoDePagoId: pagoId });

    const anulada = await e.propietario().post(`/api/bancos/notas/${pagoId}/anular`, { motivo: 'Error', fecha: HOY });

    expect(anulada.cuerpo.error.codigo).toBe('pago_sustituto_ligado_a_decision');
    expect((await origenDelMovimiento(pagoId)).modulo_de_origen).toBe('cuentas-por-pagar');
    expect((await e.propietario().get(`/api/bancos/notas/${pagoId}`)).cuerpo).toMatchObject({
      puedeAnular: false,
      ligas: [{ modulo: 'cuentas-por-pagar', clase: 'origen', situacion: 'vigente', caso: 'pago_sustituto' }],
    });
  });

  it('lista los débitos posibles con los del mismo beneficiario primero', async () => {
    const { movimientoId } = await chequeAnulado(e, '500.00', 'Beneficiario Raro');
    const otro = await notaDeDebito(e, '80.00', 'Otra persona');
    const mismo = await notaDeDebito(e, '90.00', 'Beneficiario Raro');

    const respuesta = await e.propietario().get(`${RUTA_DE_LA_BANDEJA}/${movimientoId}/pagos-sustitutos`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const ids = (respuesta.cuerpo as Array<{ movimientoId: string }>).map((p) => p.movimientoId);
    expect(ids.indexOf(mismo)).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf(mismo)).toBeLessThan(ids.indexOf(otro));
    expect(respuesta.cuerpo[ids.indexOf(mismo)]).toMatchObject({ delMismoBeneficiario: true, monto: '90.00' });
  });

  it('deshacer desliga el pago (queda sin clasificar) y el cheque vuelve a pendientes', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const pagoId = await notaDeDebito(e);
    const decidida = await descartar(e, movimientoId, {
      causa: 'ya_pagada',
      medio: 'cuenta_bancaria',
      movimientoDePagoId: pagoId,
    });

    const respuesta = await deshacer(e, movimientoId, 'Era otro pago');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
    expect(await origenDelMovimiento(pagoId)).toMatchObject({ modulo_de_origen: null, concepto: 'sin_clasificar' });
    expect((await listar(e, 'pendientes')).pendientes.some((c) => c.movimientoId === movimientoId)).toBe(true);
    expect((await auditoriaDe(decidida.cuerpo.id)).map(({ accion }) => accion)).toEqual(['anular']);
    // La decisión deshecha lo sigue citando: se puede anular, pero no eliminar (QA-R2).
    expect((await e.propietario().get(`/api/bancos/notas/${pagoId}`)).cuerpo).toMatchObject({
      puedeAnular: true,
      puedeEliminar: false,
      ligas: [{ modulo: 'cuentas-por-pagar', clase: 'pagos', situacion: 'anulada' }],
    });
  });
});

describe('ya pagada con un cheque', () => {
  it('deshecha la decisión, el cheque se anula pero no se blanquea', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const sustituto = await chequeEmitido(e);
    const delSustituto = async () => {
      const { cuerpo } = await e.propietario().get('/api/bancos/cheques');
      return (cuerpo as Array<{ id: string }>).find(({ id }) => id === sustituto.chequeId);
    };
    expect(await delSustituto()).toMatchObject({ puedeBlanquear: true });
    const decidida = await descartar(e, movimientoId, {
      causa: 'ya_pagada',
      medio: 'cuenta_bancaria',
      movimientoDePagoId: sustituto.movimientoId,
    });
    expect(decidida.estado, JSON.stringify(decidida.cuerpo)).toBe(201);
    expect((await deshacer(e, movimientoId)).estado).toBe(204);

    expect(await delSustituto()).toMatchObject({
      puedeAnular: true,
      puedeBlanquear: false,
      ligas: [{ modulo: 'cuentas-por-pagar', clase: 'pagos', situacion: 'anulada' }],
    });
  });
});

describe('ya pagada con efectivo', () => {
  const efectivo = { causa: 'ya_pagada', medio: 'efectivo', moduloDelPago: 'caja-chica' };

  it('cita el documento del otro módulo con su fecha', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const documentoDelPagoId = crypto.randomUUID();

    const respuesta = await descartar(e, movimientoId, { ...efectivo, documentoDelPagoId, fecha: HOY });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      medioDePago: 'efectivo',
      moduloDelPago: 'caja-chica',
      documentoDelPagoId,
      fecha: HOY,
      movimientoDePagoId: null,
    });
    expect(eventoDe(movimientoId)).toMatchObject({
      medio: 'efectivo',
      moduloDelPago: 'caja-chica',
      documentoDelPagoId,
    });
  });

  it('rechaza un pago de Cuentas por pagar, una fecha anterior al inicio y la falta de documento', async () => {
    const { movimientoId } = await chequeAnulado(e);
    const documentoDelPagoId = crypto.randomUUID();

    const propio = await descartar(e, movimientoId, {
      ...efectivo,
      moduloDelPago: 'cuentas-por-pagar',
      documentoDelPagoId,
      fecha: HOY,
    });
    const antiguo = await descartar(e, movimientoId, { ...efectivo, documentoDelPagoId, fecha: haceDias(31) });
    const sinDocumento = await descartar(e, movimientoId, { ...efectivo, fecha: HOY });

    expect(propio.cuerpo.error.codigo).toBe('pago_sustituto_con_origen');
    expect(antiguo.cuerpo.error.codigo).toBe('fecha_del_pago_sustituto_invalida');
    expect(sinDocumento.estado).toBe(400);
  });
});
