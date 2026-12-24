/**
 * PL-EMB-1 (§43.4): el candado de la persona al registrar, y la orden que se aplica mientras se esperaba la autorización.
 */
import { setTimeout as esperar } from 'node:timers/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import {
  aprobarSemana,
  codigoDe,
  prepararEmbargoRetenido,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';
import { avisosDe, herramientasDe } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();
let base: EmbargoRetenido;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Candados de la persona');
});

describe('el candado de la persona', () => {
  it('registrar un embargo espera a quien lo tiene tomado', async () => {
    const [orden] = await comoPropietario<{ creado_por: string }>(
      'select creado_por from planilla.descuentos_programados where id = $1',
      [base.embargoId],
    );
    let registrado = false;

    const alta = await comoUsuario({ cuenta: base.cuenta, usuarioId: orden!.creado_por }, async (sql) => {
      await sql('select planilla.bloquear_persona($1)', [base.escenario.trabajadorId]);
      const pedido = base.cuenta.propietario
        .post(RUTA_DE_DESCUENTOS, embargoDe(base.escenario, { expediente: '01234-2026-00050' }))
        .then((respuesta) => {
          registrado = true;
          return respuesta;
        });
      await esperar(1500);
      expect(registrado).toBe(false);
      return { pedido };
    });
    const respuesta = await alta.pedido;

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });
});

describe('una orden que se aplica mientras se esperaba la autorización', () => {
  it('ya no acepta lo que se pidió cambiar', async () => {
    const uso = herramientasDe(base);
    const nueva = embargoDe(base.escenario, { expediente: '01234-2026-00060', cuota: '50.00' });
    const { id } = await crearDescuento(base.cuenta.propietario, nueva);
    const pedido = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${id}`, { ...nueva, cuota: '40.00' });
    const solicitud = (await uso.pendientes(id)).find((s) => s.tipo === 'corregir_lo_que_pide');

    await aprobarSemana(base, 1);
    const respuesta = await uso.autorizar(solicitud!.id);

    expect(avisosDe(pedido)).toContain('queda_por_autorizar');
    expect(codigoDe(respuesta)).toBe('autorizacion_desactualizada');
  });
});
