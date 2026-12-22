import { cargarAnticipo, importarAnticipo } from './planilla-anticipos-cargados.soporte.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { CONSTANCIA_DE_PRESTAMO } from './planilla-descuentos.soporte.js';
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
      constancia: 'firma',
      pagador: 'Caja de la finca',
      cuota: '60.00',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const { descuento } = respuesta.cuerpo;
    expect(descuento).toMatchObject({
      clase: 'anticipo',
      montoTotal: '300.00',
      cuota: '60.00',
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
      constancia: 'firma',
    });
    const sinMontoValido = await cuenta.propietario.post('/api/planilla/anticipos', {
      ...base,
      monto: '0',
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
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
      constancia: 'firma',
      pagador: 'Caja de la finca',
      autorizacionEscrita: true,
      claveDeIdempotencia: '7f1c6a52-3b0e-4a43-9d7c-2f6f5f0d8a11',
    };

    const primera = await cuenta.propietario.post('/api/planilla/anticipos', cuerpo);
    const segunda = await cuenta.propietario.post('/api/planilla/anticipos', cuerpo);

    expect(primera.estado).toBe(201);
    expect(segunda.cuerpo.descuento.id).toBe(primera.cuerpo.descuento.id);
    await anular(primera.cuerpo.descuento.id);
  });

  it('por omisión se descuenta en cinco cuotas (CT art. 99)', async () => {
    const respuesta = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '500.00',
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.descuento).toMatchObject({ cuota: '100.00', montoTotal: '500.00' });
    expect(respuesta.cuerpo.descuento.autorizacionEscrita).toBe(false);
    await anular(respuesta.cuerpo.descuento.id);
  });

  it('un plazo menor de cinco períodos exige la autorización escrita del trabajador', async () => {
    const base = {
      trabajadorId: escenario.trabajadorId,
      monto: '500.00',
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    };

    const cuotaGrande = await cuenta.propietario.post('/api/planilla/anticipos', { ...base, cuota: '250.00' });
    const porcentajeAlto = await cuenta.propietario.post('/api/planilla/anticipos', { ...base, porcentaje: '50' });
    const autorizado = await cuenta.propietario.post('/api/planilla/anticipos', {
      ...base,
      autorizacionEscrita: true,
    });

    expect(cuotaGrande.cuerpo.error.codigo).toBe('anticipo_invalido');
    expect(porcentajeAlto.cuerpo.error.codigo).toBe('anticipo_invalido');
    expect(autorizado.estado, JSON.stringify(autorizado.cuerpo)).toBe(201);
    expect(autorizado.cuerpo.descuento).toMatchObject({ cuota: '500.00', autorizacionEscrita: true });
    await anular(autorizado.cuerpo.descuento.id);
  });

  it('un porcentaje de la base no sirve de plazo sin autorización, ni siquiera el 20 %', async () => {
    const respuesta = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '100.00',
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
      porcentaje: '20',
    });

    expect(respuesta.cuerpo.error.codigo).toBe('anticipo_invalido');
  });

  it('crear o editar un anticipo desde el descuento también respeta los cinco períodos', async () => {
    const anticipo = {
      trabajadorId: escenario.trabajadorId,
      clase: 'anticipo',
      forma: 'cuota',
      cuota: '500.00',
      montoTotal: '500.00',
      fechaDeInicio: '2026-03-02',
    };
    const corto = await importarAnticipo(cuenta.propietario, anticipo);
    const creado = await cargarAnticipo(cuenta.propietario, { ...anticipo, cuota: '100.00' });
    const editado = await cuenta.propietario.put(`${RUTA}/${creado.id}`, anticipo);

    expect(corto.cuerpo.errores[0].mensaje).toContain('períodos');
    expect(editado.cuerpo.error.codigo).toBe('anticipo_invalido');
    await anular(creado.id);
  });

  it('un anticipo ya pagado no se corrige: solo se termina o se anula', async () => {
    const pagado = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '500.00',
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });
    const { descuento } = pagado.cuerpo;

    const edicion = await cuenta.propietario.put(`${RUTA}/${descuento.id}`, {
      trabajadorId: escenario.trabajadorId,
      clase: 'anticipo',
      forma: 'cuota',
      cuota: '50.00',
      montoTotal: '250.00',
      fechaDeInicio: descuento.fechaDeInicio,
    });

    expect(edicion.cuerpo.error.codigo).toBe('anticipo_pagado_no_se_corrige');
    await anular(descuento.id);
  });

  it('un préstamo del patrono o una deuda de la tienda va como deuda con el patrono, no como anticipo', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, {
      trabajadorId: escenario.trabajadorId,
      clase: 'deuda_con_el_patrono',
      forma: 'cuota',
      cuota: '100.00',
      montoTotal: '300.00',
      fechaDeInicio: '2026-03-02',
      ...CONSTANCIA_DE_PRESTAMO,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ clase: 'deuda_con_el_patrono', formaDePago: null });
    await anular(respuesta.cuerpo.id);
  });
});
