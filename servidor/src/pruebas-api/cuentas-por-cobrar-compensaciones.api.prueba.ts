/** COMP-1: compensar lo que se debe con lo que nos deben, verlo y anularlo entero. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { auditoriaDe } from './soporte/cuentas-por-cobrar-funciones.js';
import { documentoDeVentaDePrueba, RUTA_DOCUMENTOS_DE_VENTA } from './soporte/escenario-de-ventas.js';
import {
  EscenarioDeCompensaciones,
  exito,
  publicarPermisosDeCompensar,
  RUTA_DE_COMPENSACIONES as RUTA,
} from './soporte/escenario-de-compensaciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCompensaciones;

afterAll(() => publicarPermisosDeCompensar(false));

beforeAll(async () => {
  publicarPermisosDeCompensar(false);
  e = await EscenarioDeCompensaciones.preparar(entorno, 'compensar');
});

const liquidarComoCompensacion = (numero: string) =>
  e.propietario.post(
    RUTA_DOCUMENTOS_DE_VENTA,
    documentoDeVentaDePrueba(e.cobros.escenario, {
      serie: 'LQ',
      numero,
      destino: 'ninguno',
      liquidacion: [{ clase: 'compensacion', monto: '1120.00', motivo: 'Cambio por insumos' }],
    }),
  );

describe('mientras Compensar está en preparación', () => {
  it('no se ofrece en los roles y la liquidación de Libro de ventas sigue como antes', async () => {
    const grupos = exito(await e.propietario.get('/api/permisos'));
    expect(JSON.stringify(grupos)).not.toContain('compensaciones');
    exito(await liquidarComoCompensacion('antes'), 201);
  });
});

describe('compensar', () => {
  beforeAll(() => publicarPermisosDeCompensar());

  it('propone el menor de los dos totales, del documento más viejo al más nuevo', async () => {
    const porCobrar = await e.porCobrar('1680.00');
    const porPagar = await e.porPagar('1120.00');
    const sinAutorizar = await e.porPagar('560.00', { autorizada: false });
    const propuesta = exito(await e.propietario.get(`${RUTA}/propuesta?clienteId=${e.clienteId}`));
    expect(propuesta.total).toBe('1120.00');
    expect(propuesta.porCobrar).toContainEqual(expect.objectContaining({ cargoId: porCobrar, propuesto: '1120.00' }));
    expect(propuesta.porPagar).toContainEqual(expect.objectContaining({ cargoId: porPagar, propuesto: '1120.00' }));
    expect(propuesta.porPagar).toContainEqual(
      expect.objectContaining({ cargoId: sinAutorizar, autorizado: false, propuesto: '0.00' }),
    );
  });

  it('baja los dos saldos, crea la contraseña y al anular los devuelve', async () => {
    const porCobrar = await e.porCobrar('1680.00');
    const porPagar = await e.porPagar('1120.00');
    const hecha = exito(await e.compensar(e.cuerpo([[porCobrar, '1120.00']], [[porPagar, '1120.00']])), 201);
    expect(hecha).toMatchObject({ monto: '1120.00', estado: 'vigente', anulacion: null });
    expect(hecha.porCobrar[0]).toMatchObject({ saldoAnterior: '1680.00', saldoNuevo: '560.00' });
    expect(hecha.porPagar[0]).toMatchObject({ saldoAnterior: '1120.00', saldoNuevo: '0.00' });
    expect(await e.saldoPorCobrar(porCobrar)).toBe('560.00');
    expect(await e.saldoPorPagar(porPagar)).toBe('0.00');

    const anulada = exito(await e.anular(hecha.id));
    expect(anulada).toMatchObject({ estado: 'anulado', anulacion: { porErrorDeRegistro: true }, avisos: [] });
    expect(await e.saldoPorCobrar(porCobrar)).toBe('1680.00');
    expect(await e.saldoPorPagar(porPagar)).toBe('1120.00');
    const contrasenas = await comoPropietario<{ estado: string }>(
      `select c.estado from cuentas_por_pagar.contrasenas c
       join cuentas_por_cobrar.compensaciones k on k.contrasena_creada_id = c.id where k.id = $1`,
      [hecha.id],
    );
    expect(contrasenas).toEqual([{ estado: 'anulada' }]);
    const { empresaId } = e.cobros.escenario.cuenta;
    const rastro = await auditoriaDe('cuentas-por-cobrar.compensaciones', empresaId);
    expect(rastro).toContainEqual(expect.objectContaining({ accion: 'anular', registro_id: hecha.id }));
    expect((await e.anular(hecha.id)).cuerpo.error.codigo).toBe('compensacion_ya_anulada');
  });

  it('ninguna mitad se toca sola', async () => {
    const porCobrar = await e.porCobrar();
    const porPagar = await e.porPagar();
    const hecha = exito(await e.compensar(e.cuerpo([[porCobrar, '500.00']], [[porPagar, '500.00']])), 201);
    const [fila] = await comoPropietario<{ cobro_id: string; pago_id: string; aplicacion: string }>(
      `select k.cobro_id, k.pago_id, a.id as aplicacion from cuentas_por_cobrar.compensaciones k
       join cuentas_por_cobrar.aplicaciones_de_cobros a on a.cobro_id = k.cobro_id where k.id = $1`,
      [hecha.id],
    );
    const motivo = { motivo: 'por un lado' };
    const delCobro = await e.propietario.post(`/api/cuentas-por-cobrar/cobros/${fila!.cobro_id}/anular`, motivo);
    const delPago = await e.propietario.post(`/api/cuentas-por-pagar/pagos/${fila!.pago_id}/anular`, motivo);
    const aplicacion = await e.propietario.post(
      `/api/cuentas-por-cobrar/aplicaciones-de-cobros/${fila!.aplicacion}/quitar`,
      motivo,
    );
    expect(delCobro.cuerpo.error.codigo).toBe('cobro_de_compensacion');
    expect(delPago.cuerpo.error.codigo).toBe('pago_de_compensacion');
    expect(aplicacion.cuerpo.error?.codigo, JSON.stringify(aplicacion.cuerpo)).toBe('cobro_de_compensacion');
  });

  it('su factura tampoco se anula desde Libro de ventas mientras esté compensada', async () => {
    const factura = await e.cobros.facturar('224.00');
    const porPagar = await e.porPagar('224.00');
    exito(await e.compensar(e.cuerpo([[factura.id, '224.00']], [[porPagar, '224.00']])), 201);
    const anulada = await e.propietario.post(`${RUTA_DOCUMENTOS_DE_VENTA}/${factura.libro}/anular`, {
      causa: 'error_de_captura',
      motivo: 'por un lado',
    });
    expect(anulada.cuerpo.error?.codigo, JSON.stringify(anulada.cuerpo)).toBe('cobro_de_compensacion');
    expect(await e.saldoPorCobrar(factura.id)).toBe('0.00');
  });

  it('un reintento devuelve la misma y la misma clave con otro contenido o ya anulada se rechaza', async () => {
    const porCobrar = await e.porCobrar();
    const porPagar = await e.porPagar();
    const cuerpo = e.cuerpo([[porCobrar, '100.00']], [[porPagar, '100.00']]);
    const primera = exito(await e.compensar(cuerpo), 201);
    expect(exito(await e.compensar(cuerpo), 201).id).toBe(primera.id);
    const otra = await e.compensar({ ...cuerpo, referenciaDelAcuerdo: 'Otra' });
    expect(otra.cuerpo.error.codigo).toBe('clave_de_idempotencia_reutilizada');
    exito(await e.anular(primera.id, { referenciaDeAnulacion: 'Acuerdo de ambos' }));
    expect((await e.compensar(cuerpo)).cuerpo.error.codigo).toBe('compensacion_repetida_ya_anulada');
    expect(await e.saldoPorCobrar(porCobrar)).toBe('1120.00');
  });

  it('con la cartera, la clase vieja de Libro de ventas ya no se acepta', async () => {
    const respuesta = await liquidarComoCompensacion('despues');
    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('compensacion_va_en_la_cartera');
  });
});
