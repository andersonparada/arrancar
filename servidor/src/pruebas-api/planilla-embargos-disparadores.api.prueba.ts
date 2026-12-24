/**
 * PL-EMB-1: lo que la base cuida por debajo de los casos de uso (disparadores 3, 4 y 8) y lo que deja de valer entre que
 * se pide y se autoriza.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoUsuario, insertar, type Sql } from './soporte/transaccion-de-embargos.js';
import { crearDescuento, embargoDe, planillaConDias } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { calcular, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { herramientasDe } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();
let base: EmbargoRetenido;
let uso: ReturnType<typeof herramientasDe>;
let segunda: string;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Disparadores de embargos');
  uso = herramientasDe(base);
  const cambios = { expediente: '01234-2026-00002' };
  segunda = (await crearDescuento(base.cuenta.propietario, embargoDe(base.escenario, cambios))).id;
});

async function quienRegistro(id: string) {
  const [orden] = await comoPropietario<{ creado_por: string }>(
    'select creado_por from planilla.descuentos_programados where id = $1',
    [id],
  );
  return { cuenta: base.cuenta, usuarioId: orden!.creado_por };
}

const cerrarPorPlanilla = (planillaId: string) =>
  uso.escribir(
    'descuentos_programados',
    segunda,
    `estado = 'terminado', causa_del_cierre = 'planilla', cubierto_en_planilla_id = '${planillaId}'`,
  );

describe('el cierre que dice venir de una planilla', () => {
  it('no se cree con una planilla aprobada sin línea de esa orden', async () => {
    await expect(cerrarPorPlanilla(base.planillaId)).rejects.toThrow(/cambio_sin_autorizar/);
  });

  it('ni con una sin aprobar, aunque tenga su línea', async () => {
    const planillaId = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 1 });
    expect((await calcular(base, planillaId)).estado).toBe(200);

    await expect(cerrarPorPlanilla(planillaId)).rejects.toThrow(/cambio_sin_autorizar/);
    expect(
      (await base.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/descartar`, {})).estado,
    ).toBeLessThan(500);
  });

  it('ni con la orden de otra persona', async () => {
    const terceroId = await nuevaPersona(base.cuenta);
    const alta = await base.cuenta.propietario.post(
      '/api/planilla/trabajadores',
      altaDeTrabajador(base.escenario, { trabajador: { terceroId } }),
    );
    expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    const ajena = embargoDe(base.escenario, { trabajadorId: alta.cuerpo.trabajador.id });
    const otra = (await crearDescuento(base.cuenta.propietario, ajena)).id;
    // Con dos órdenes que compiten, terminar la de esta otra persona pide su autorización.
    await crearDescuento(base.cuenta.propietario, { ...ajena, expediente: '01234-2026-00003' });

    const falso = uso.escribir(
      'descuentos_programados',
      otra,
      `estado = 'terminado', causa_del_cierre = 'planilla', cubierto_en_planilla_id = '${base.planillaId}'`,
    );

    await expect(falso).rejects.toThrow(/cambio_sin_autorizar/);
  });
});

describe('el alta escrita por fuera del caso de uso', () => {
  const copiar = (sql: Sql, cambios: Record<string, unknown>) =>
    sql<{ id: string }>(
      `insert into planilla.descuentos_programados
       select (jsonb_populate_record(d, jsonb_build_object('id', gen_random_uuid()) || $2::jsonb)).*
         from planilla.descuentos_programados d where d.id = $1 returning id`,
      [base.embargoId, JSON.stringify(cambios)],
    );

  it('un embargo sin su orden no se guarda', async () => {
    const escribir = comoUsuario(await quienRegistro(base.embargoId), (sql) => copiar(sql, {}));

    await expect(escribir).rejects.toThrow(/embargo_sin_orden/);
  });

  it('una orden anterior a otra no se guarda sin su solicitud', async () => {
    const escribir = comoUsuario(await quienRegistro(base.embargoId), async (sql) => {
      const [nueva] = await copiar(sql, { fecha_de_notificacion: '2026-01-05' });
      const [orden] = await sql('select * from planilla.ordenes_de_embargo where descuento_id = $1', [base.embargoId]);
      await insertar(sql, 'ordenes_de_embargo', { ...orden, descuento_id: nueva!.id, referencia: 'EMB-PRUEBA01' });
    });

    await expect(escribir).rejects.toThrow(/alta_anterior_sin_solicitar/);
  });
});
