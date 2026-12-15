import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
const RUTA = '/api/planilla/descuentos';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Anticipos',
    usuario: 'propietarioanticipos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
});

const MOTIVO = 'Se registró para la prueba';
const anular = (id: string) => cuenta.propietario.post(`${RUTA}/${id}/anular`, { motivo: MOTIVO });

describe('anticipos de salario', () => {
  it('sin Bancos se entrega en efectivo y queda el pagador, el rastro y el descuento por el monto', async () => {
    const respuesta = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '300.00',
      forma: 'efectivo_sin_banco',
      pagador: 'Caja de la finca',
      cuota: '100.00',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const { descuento } = respuesta.cuerpo;
    expect(descuento).toMatchObject({
      clase: 'anticipo',
      montoTotal: '300.00',
      cuota: '100.00',
      formaDePago: 'efectivo_sin_banco',
      pagador: 'Caja de la finca',
      movimientoId: null,
    });
    expect((await rastroDe('planilla.descuentos', descuento.id)).map((fila) => fila.accion)).toContain('pagar');
    const eventos = await comoPropietario<{ nombre: string }>(
      `select nombre from core.registro_de_eventos where datos->>'descuentoId' = $1`,
      [descuento.id],
    );
    expect(eventos.map((e) => e.nombre)).toEqual(['planilla.anticipo_pagado']);
    const anulado = await anular(descuento.id);
    expect(anulado.estado).toBe(200);
    expect((await rastroDe('planilla.descuentos', descuento.id)).map((fila) => fila.accion)).toContain('anular');
  });

  it('por banco exige el módulo Bancos y el efectivo exige quién lo entrega', async () => {
    const base = { trabajadorId: escenario.trabajadorId, monto: '100.00' };

    const transferencia = await cuenta.propietario.post('/api/planilla/anticipos', {
      ...base,
      forma: 'transferencia',
      cuentaBancariaId: escenario.grupoDePagoId,
    });
    const sinPagador = await cuenta.propietario.post('/api/planilla/anticipos', {
      ...base,
      forma: 'efectivo_sin_banco',
    });
    const sinMontoValido = await cuenta.propietario.post('/api/planilla/anticipos', {
      ...base,
      monto: '0',
      forma: 'efectivo_sin_banco',
      pagador: 'Caja de la finca',
    });

    expect(transferencia.cuerpo.error.codigo).toBe('requiere_bancos');
    expect(sinPagador.cuerpo.error.codigo).toBe('anticipo_invalido');
    expect(sinMontoValido.cuerpo.error.codigo).toBe('anticipo_invalido');
  });

  it('con la misma clave de idempotencia un reintento no repite el anticipo', async () => {
    const cuerpo = {
      trabajadorId: escenario.trabajadorId,
      monto: '50.00',
      forma: 'efectivo_sin_banco',
      pagador: 'Caja de la finca',
      claveDeIdempotencia: '7f1c6a52-3b0e-4a43-9d7c-2f6f5f0d8a11',
    };

    const primera = await cuenta.propietario.post('/api/planilla/anticipos', cuerpo);
    const segunda = await cuenta.propietario.post('/api/planilla/anticipos', cuerpo);

    expect(primera.estado).toBe(201);
    expect(segunda.cuerpo.descuento.id).toBe(primera.cuerpo.descuento.id);
    await anular(primera.cuerpo.descuento.id);
  });
});
