import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
const RUTA = '/api/planilla/descuentos';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let bancos: { cuentaBancariaId: string; chequeraId: string };
let sinPagar: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Anticipos con bancos',
    usuario: 'propietarioanticiposbancos',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  escenario = await prepararPlanilla(cuenta);
  bancos = await cuentaConChequera(cuenta.propietario, 'Anticipos', '50000.00');
  sinPagar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin pagar',
    apellidos: 'De anticipos',
    permisos: [
      'planilla.planillas.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
      'planilla.descuentos.ver',
      'planilla.descuentos.anular',
      'planilla.montos.ver',
    ],
  });
});

const registrar = (cambios: Record<string, unknown>) =>
  cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto: '400.00',
    ...cambios,
  });

const conceptoDelMovimiento = async (movimientoId: string) =>
  (
    await comoPropietario<{ clave: string }>(
      `select c.clave_de_sistema as clave from bancos.movimientos m
         join bancos.conceptos c on c.id = m.concepto_id where m.id = $1`,
      [movimientoId],
    )
  )[0]?.clave;

const estaRevertido = async (movimientoId: string) =>
  (
    await comoPropietario<{ revertido: boolean }>(
      `select (anulado_en is not null or revertido_en is not null) as revertido from bancos.movimientos where id = $1`,
      [movimientoId],
    )
  )[0]?.revertido;

const eventosDe = (descuentoId: string) =>
  comoPropietario<{ nombre: string }>(
    `select nombre from core.registro_de_eventos where datos->>'descuentoId' = $1 order by numero`,
    [descuentoId],
  );

describe('anticipo pagado por Bancos', () => {
  it('por transferencia crea una nota de débito con el concepto de anticipos y publica el evento', async () => {
    const respuesta = await registrar({ forma: 'transferencia', cuentaBancariaId: bancos.cuentaBancariaId });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const { descuento } = respuesta.cuerpo;
    expect(descuento).toMatchObject({ formaDePago: 'transferencia', montoTotal: '400.00' });
    expect(descuento.movimientoId).not.toBeNull();
    expect(await conceptoDelMovimiento(descuento.movimientoId)).toBe('anticipo_de_salario');
    expect((await eventosDe(descuento.id)).map((e) => e.nombre)).toEqual(['planilla.anticipo_pagado']);
    expect((await rastroDe('planilla.descuentos', descuento.id)).map((fila) => fila.accion)).toContain('pagar');
  });

  it('por cheque lo emite no negociable de la chequera', async () => {
    const respuesta = await registrar({ forma: 'cheque', chequeraId: bancos.chequeraId });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const { descuento } = respuesta.cuerpo;
    expect(descuento.formaDePago).toBe('cheque');
    expect(await conceptoDelMovimiento(descuento.movimientoId)).toBe('anticipo_de_salario');
  });

  it('Bancos no deja anular a mano el movimiento de un anticipo vigente', async () => {
    const { descuento } = (await registrar({ forma: 'transferencia', cuentaBancariaId: bancos.cuentaBancariaId }))
      .cuerpo;
    const operador = await operadorDeLaCuenta(cuenta);

    await expect(
      mediador.avisar(operador, 'bancos.movimiento_por_cambiar', {
        movimientoId: descuento.movimientoId,
        moduloDeOrigen: 'planilla',
        documentoDeOrigenId: descuento.id,
        cambio: 'anular',
        formaDeAnulacion: 'sin_inverso',
        motivo: 'Prueba',
        fecha: null,
      }),
    ).rejects.toMatchObject({ codigo: 'movimiento_de_anticipo' });
  });

  it('anular el anticipo revierte el movimiento de Bancos, deja el rastro y publica anticipo_anulado', async () => {
    const { descuento } = (await registrar({ forma: 'transferencia', cuentaBancariaId: bancos.cuentaBancariaId }))
      .cuerpo;

    const anulado = await cuenta.propietario.post(`${RUTA}/${descuento.id}/anular`, { motivo: 'Se entregó por error' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
    expect(await estaRevertido(descuento.movimientoId)).toBe(true);
    expect((await eventosDe(descuento.id)).map((e) => e.nombre)).toEqual([
      'planilla.anticipo_pagado',
      'planilla.anticipo_anulado',
    ]);
    expect((await rastroDe('planilla.descuentos', descuento.id)).map((fila) => fila.accion)).toContain('anular');
    const [evento] = await comoPropietario<{ datos: Record<string, unknown> }>(
      `select datos from core.registro_de_eventos where nombre = 'planilla.anticipo_anulado' and datos->>'descuentoId' = $1`,
      [descuento.id],
    );
    expect(evento?.datos).toMatchObject({ tipo: 'reversion', saldoCondonadoCentavos: 0 });
  });

  it('quien no puede pagar anticipos no anula uno ya pagado', async () => {
    const { descuento } = (await registrar({ forma: 'transferencia', cuentaBancariaId: bancos.cuentaBancariaId }))
      .cuerpo;

    const respuesta = await sinPagar.post(`${RUTA}/${descuento.id}/anular`, { motivo: 'Quiero anularlo' });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('anticipos_sin_permiso');
  });
});
