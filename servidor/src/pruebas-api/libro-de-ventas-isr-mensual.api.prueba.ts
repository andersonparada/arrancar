/**
 * ISR mensual del opcional simplificado (LV-5) por la API: facturas «sujetas a retención» y de «pago directo», el
 * impuesto del pago directo sobre el total del mes, el vencimiento, los avisos, la marca de mes pagado con su anulación
 * auditada y los permisos.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, consultar, HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { hacerAgenteElCliente, RUTA_RETENCIONES } from './soporte/escenario-de-retenciones-de-venta.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  registrarCliente,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const ISR = '/api/libro-de-ventas/isr-mensual';
const PERIODO = HOY.slice(0, 7);
const MES_PASADO = primerDiaDelMes(-1).slice(0, 7);
let escenario: EscenarioDeVentas;
let general: EscenarioDeVentas;
let soloVer: ClienteApi;
let pagador: ClienteApi;
const ids: Record<string, string> = {};

const propietario = () => escenario.cuenta.propietario;
const registrar = async (nombre: string, cambios: Record<string, unknown>) => {
  const lineas = [{ conceptoDeIngresoId: escenario.conceptoId, total: cambios['total'] ?? '11200.00' }];
  const cuerpo = documentoDeVentaDePrueba(escenario, { lineas, ...cambios });
  delete (cuerpo as Record<string, unknown>)['total'];
  const respuesta = await propietario().post(RUTA, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  ids[nombre] = respuesta.cuerpo.documento.id;
};
const isrDe = async (periodo = PERIODO) => (await propietario().get(`${ISR}/${periodo}`)).cuerpo;
const clasificacion = (isr: { filas: Array<{ documentoId: string; clasificacion: string }> }, nombre: string) =>
  isr.filas.find((f) => f.documentoId === ids[nombre])?.clasificacion;

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasisr');
  general = await prepararEscenarioDeVentas(entorno, 'ventasisrgeneral');
  await configurarEmpresa(escenario.cuenta, { regimenIsr: 'opcional_simplificado', agenteDeRetencionIva: 'ninguno' });
  await hacerAgenteElCliente(escenario, { retieneIsr: true });
  await registrar('retenida', { serie: 'I', numero: '1' });
  const sinRetener = await registrarCliente(escenario.cuenta, 'Cliente que no retiene');
  await registrar('sinRetener', { serie: 'I', numero: '2', clienteId: sinRetener.clienteId });
  await registrar('chica', { serie: 'I', numero: '3', total: '2240.00' });
  await registrar('nota', {
    tipo: 'nota_de_credito',
    documentoAfectadoId: ids['retenida'],
    serie: 'IN',
    numero: '1',
    total: '1120.00',
  });
  await registrar('delMesPasado', { serie: 'I', numero: '4', fechaEmision: `${MES_PASADO}-10` });
  soloVer = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Solo ver',
    apellidos: 'Isr',
    permisos: ['libro-de-ventas.libro.ver'],
  });
  pagador = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Pagador',
    apellidos: 'Isr',
    permisos: ['libro-de-ventas.libro.ver', 'libro-de-ventas.isr-mensual.pagar'],
  });
});

afterAll(() => vi.restoreAllMocks());

describe('datos para el ISR mensual', () => {
  it('separa lo sujeto a retención del pago directo y calcula el impuesto sobre el total del mes', async () => {
    const isr = await isrDe();

    expect(isr).toMatchObject({
      periodo: PERIODO,
      aplica: true,
      rentasTotales: '21000.00',
      rentasConRetencion: '9000.00',
      rentasDePagoDirecto: '12000.00',
      impuestoDelPagoDirecto: '600.00',
      pagado: null,
    });
    expect(clasificacion(isr, 'retenida')).toBe('sujeta_a_retencion');
    expect(clasificacion(isr, 'nota')).toBe('sujeta_a_retencion');
    expect(clasificacion(isr, 'sinRetener')).toBe('pago_directo');
    expect(clasificacion(isr, 'chica')).toBe('pago_directo');
    expect(isr.filas.find((f: { documentoId: string }) => f.documentoId === ids['retenida']).retencion).toBe(
      'esperada',
    );
  });

  it('trae el vencimiento: el décimo día hábil del mes siguiente', async () => {
    const { vencimiento } = await isrDe();

    const siguiente = primerDiaDelMes(1).slice(0, 7);
    expect(vencimiento.startsWith(siguiente)).toBe(true);
    const dia = Number(vencimiento.slice(8));
    expect(dia).toBeGreaterThanOrEqual(12);
    expect(dia).toBeLessThanOrEqual(22);
  });

  it('avisa de la retención sin constancia solo cuando el mes ya cerró', async () => {
    const actual = await isrDe();
    const pasado = await isrDe(MES_PASADO);

    expect(actual.avisos).toEqual([]);
    expect(pasado.avisos).toEqual([expect.stringContaining('retienen sin constancia')]);
  });

  it('en un régimen que no es el opcional simplificado no hay ISR mensual aquí', async () => {
    const vacio = await general.cuenta.propietario.get(`${ISR}/${PERIODO}`);
    const marcar = await general.cuenta.propietario.post(`${ISR}/${PERIODO}/pagado`, {});

    expect(vacio.cuerpo).toMatchObject({ aplica: false, filas: [], rentasTotales: '0.00' });
    expect(marcar.estado).toBe(422);
    expect(marcar.cuerpo.error.codigo).toBe('isr_mensual_no_aplica');
  });

  it('ver exige libro.ver y no mezcla cuentas', async () => {
    const sinPermiso = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Sin',
      apellidos: 'Permiso',
      permisos: ['libro-de-ventas.documentos.ver'],
    });

    expect((await sinPermiso.get(`${ISR}/${PERIODO}`)).estado).toBe(403);
    expect((await soloVer.get(`${ISR}/${PERIODO}`)).estado).toBe(200);
    expect((await general.cuenta.propietario.get(`${ISR}/${PERIODO}`)).cuerpo.filas).toEqual([]);
  });
});

describe('marcar el mes como pagado', () => {
  it('exige isr-mensual.pagar', async () => {
    expect((await soloVer.post(`${ISR}/${PERIODO}/pagado`, {})).estado).toBe(403);
    expect((await soloVer.post(`${ISR}/${PERIODO}/pagado/anular`, { motivo: 'x' })).estado).toBe(403);
  });

  it('guarda la clasificación de cada factura y no deja marcarlo dos veces', async () => {
    const marcado = await pagador.post(`${ISR}/${PERIODO}/pagado`, { numeroDeFormulario: 'SAT-1311-123' });
    const repetido = await pagador.post(`${ISR}/${PERIODO}/pagado`, {});

    expect(marcado.estado, JSON.stringify(marcado.cuerpo)).toBe(201);
    expect(marcado.cuerpo).toMatchObject({ numeroDeFormulario: 'SAT-1311-123' });
    expect(repetido.estado).toBe(409);
    expect(repetido.cuerpo.error.codigo).toBe('isr_mensual_ya_pagado');
    expect((await isrDe()).pagado).toMatchObject({ id: marcado.cuerpo.id, numeroDeFormulario: 'SAT-1311-123' });
    const [fila] = await consultar<{ foto: { documentos: unknown[]; impuestoDelPagoDirecto: string } }>(
      'select foto from libro_de_ventas.pagos_de_isr_mensual where id = $1',
      [marcado.cuerpo.id],
    );
    expect(fila!.foto.documentos).toHaveLength(4);
    expect(fila!.foto.impuestoDelPagoDirecto).toBe('600.00');
  });

  it('una retención que llega después a una factura ya pagada como pago directo avisa de un posible pago doble', async () => {
    const informada = await propietario().post(RUTA_RETENCIONES, {
      documentoId: ids['sinRetener'] ?? '',
      regla: 'isr_opcional_simplificado',
      base: '10000.00',
      monto: '500.00',
    });

    const isr = await isrDe();

    expect(informada.estado, JSON.stringify(informada.cuerpo)).toBe(201);
    expect(clasificacion(isr, 'sinRetener')).toBe('sujeta_a_retencion');
    expect(isr.avisos).toEqual([expect.stringContaining('Posible pago doble')]);
  });

  it('anular la marca queda en la auditoría con la marca como estaba y deja marcar de nuevo', async () => {
    const { id } = (await isrDe()).pagado;

    const anulada = await pagador.post(`${ISR}/${PERIODO}/pagado/anular`, { motivo: 'Me equivoqué de mes' });
    const sinMarca = await pagador.post(`${ISR}/${PERIODO}/pagado/anular`, { motivo: 'Otra vez' });

    expect(anulada.estado).toBe(204);
    expect(sinMarca.estado).toBe(404);
    expect((await isrDe()).pagado).toBeNull();
    const auditoria = await consultar<{ anterior: { id: string; numeroDeFormulario: string }; motivo: string }>(
      "select anterior, motivo from core.auditoria where recurso = 'libro-de-ventas.pagos-de-isr-mensual' and registro_id = $1 and accion = 'anular'",
      [id],
    );
    expect(auditoria).toEqual([
      { anterior: expect.objectContaining({ id, numeroDeFormulario: 'SAT-1311-123' }), motivo: 'Me equivoqué de mes' },
    ]);
    const otra = await pagador.post(`${ISR}/${PERIODO}/pagado`, { pagadoEn: HOY });
    expect(otra.estado).toBe(201);
  });
});
