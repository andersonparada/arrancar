/** PL-MES-1 (PL-CU-FI): corregir una fecha de ingreso mal escrita. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

const TRABAJADORES = '/api/planilla/trabajadores';
const MOTIVO = 'La fecha se escribió mal en el alta';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let consecutivo = 0;

const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
const codigos = (respuesta: { cuerpo: { advertencias: { codigo: string }[] } }) =>
  respuesta.cuerpo.advertencias.map(({ codigo }) => codigo);

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Fecha de ingreso',
    usuario: 'propietarioingreso',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Ingreso',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

/** Otra persona que ingresó el 2 de marzo de 2026. */
async function otraPersona() {
  consecutivo += 1;
  const terceroId = await nuevaPersona(cuenta, { nit: nitValido(`88${String(consecutivo).padStart(5, '0')}`) });
  const alta = await cuenta.propietario.post(TRABAJADORES, altaDeTrabajador({ ...escenario, terceroId }));
  ok(alta);
  return {
    trabajadorId: alta.cuerpo.trabajador.id as string,
    relacionId: alta.cuerpo.relaciones[0].id as string,
    condicionId: alta.cuerpo.condiciones[0].id as string,
  };
}

type Persona = Awaited<ReturnType<typeof otraPersona>>;

const corregir = (persona: Persona, fechaDeInicio: string, cambios: Record<string, unknown> = {}) =>
  cuenta.propietario.put(`${TRABAJADORES}/${persona.trabajadorId}/relaciones/${persona.relacionId}/fecha-de-inicio`, {
    fechaDeInicio,
    motivo: MOTIVO,
    ...cambios,
  });

async function planillaConRecibo(persona: Persona, semana: number) {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, semana);
  const fecha = new Date(Date.UTC(2026, 2, 2 + 7 * semana)).toISOString().slice(0, 10);
  const novedades = [{ ...novedadDeDias(escenario, fecha), trabajadorId: persona.trabajadorId }];
  ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades }));
  ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {}));
  return planilla.id;
}

describe('corregir la fecha de ingreso', () => {
  it('al adelantarla mueve la relación, su condición y la antigüedad, avisa y queda en la auditoría', async () => {
    const persona = await otraPersona();

    const respuesta = await corregir(persona, '2026-02-02');

    ok(respuesta);
    expect(respuesta.cuerpo.relaciones[0]).toMatchObject({
      fechaDeInicio: '2026-02-02',
      antiguedadDesde: '2026-02-02',
      constanciaVerbalEntregadaEn: null,
      fechaDeEnvioADgt: null,
    });
    expect(respuesta.cuerpo.relaciones[0].inicioCorregidoEn).not.toBeNull();
    expect(respuesta.cuerpo.condiciones[0].vigenteDesde).toBe('2026-02-02');
    expect(codigos(respuesta)).toEqual(expect.arrayContaining(['papeles_por_rehacer', 'dias_sin_trabajo_anotado']));
    const filas = await comoPropietario<{ recurso: string; motivo: string }>(
      `select recurso, motivo from core.auditoria where accion = 'corregir' and registro_id::text = any($1::text[])
        order by recurso`,
      [[persona.trabajadorId, persona.condicionId]],
    );
    expect(filas.map(({ recurso }) => recurso)).toEqual(['planilla.condiciones', 'planilla.trabajadores']);
  });

  it('al atrasarla pide confirmar, y con la misma fecha no cambia nada', async () => {
    const persona = await otraPersona();

    const sinConfirmar = await corregir(persona, '2026-03-09');
    expect(sinConfirmar.cuerpo.error.codigo).toBe('confirme_que_quita_tiempo');
    ok(await corregir(persona, '2026-03-09', { confirmaQueQuitaTiempo: true }));

    const igual = await corregir(persona, '2026-03-09');
    ok(igual);
    expect(igual.cuerpo.advertencias).toEqual([]);
  });

  it('no se atrasa dejando fuera lo ya anotado, y dice cuántos son', async () => {
    const persona = await otraPersona();
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 1);
    const novedades = [{ ...novedadDeDias(escenario, '2026-03-09'), trabajadorId: persona.trabajadorId }];
    ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades }));

    const respuesta = await corregir(persona, '2026-03-16', { confirmaQueQuitaTiempo: true });

    expect(respuesta.cuerpo.error.mensaje).toContain('Hay registros de la persona en 1 día antes de esa fecha');
    expect(respuesta.cuerpo.error.mensaje).toContain('09/03/2026');
  });

  it('con la planilla calculada pide volverla a borrador; aprobada, manda a la antigüedad', async () => {
    const persona = await otraPersona();
    const planillaId = await planillaConRecibo(persona, 2);

    const calculada = await corregir(persona, '2026-02-02');
    expect(calculada.cuerpo.error.mensaje).toContain('Vuelva la planilla a borrador');

    const motivo = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
    ok(await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, motivo));
    const antes = await corregir(persona, '2026-02-02');
    expect(antes.cuerpo.error.mensaje).toContain('Corrija "Antigüedad desde"');
    const despues = await corregir(persona, '2026-03-05', { confirmaQueQuitaTiempo: true });
    expect(despues.cuerpo.error.mensaje).toContain('no se puede atrasar');

    const usuarioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
    const contexto = { cuentaId: cuenta.cuentaId, empresaId: cuenta.empresaId, usuarioId };
    const porSql = (sql: string, id: string) => comoAplicacion(contexto, { sql, parametros: [id] });
    await expect(
      porSql(
        `update planilla.relaciones_laborales set fecha_de_inicio = '2026-02-02' where id = $1`,
        persona.relacionId,
      ),
    ).rejects.toThrow('relacion_con_recibos');
    await expect(
      porSql(`update planilla.condiciones set vigente_desde = '2026-02-02' where id = $1`, persona.condicionId),
    ).rejects.toThrow('condicion_con_recibos');
  });

  it('no deja a una persona menor de edad en su nuevo ingreso ni admite motivo corto', async () => {
    const persona = await otraPersona();

    expect((await corregir(persona, '1990-01-01')).cuerpo.error.codigo).toBe('edad_minima');
    expect((await corregir(persona, '2026-02-02', { motivo: 'error' })).estado).toBe(400);
  });
});
