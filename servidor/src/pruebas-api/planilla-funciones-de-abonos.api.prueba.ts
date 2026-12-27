/**
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.10): lo que la base cuida de los abonos y reintegros, de la constancia y del
 * plan del anticipo. Los checks, la RLS, la cascada de alcance, las funciones del saldo y el disparador.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let propia: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
type DescuentoDePrueba = { id: string; localidadId: string; grupoDePagoId: string };
let deuda: DescuentoDePrueba;
let anticipo: DescuentoDePrueba;

/** Como la aplicación, con la empresa y el alcance total de localidades y grupos (así lo ve quien tiene acceso a todo). */
async function comoAplicacionConAlcance<T extends pg.QueryResultRow>(cuenta: CuentaDePrueba, sql: string) {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(
      `select set_config('app.cuenta_id', $1, true), set_config('app.empresa_id', $2, true),
              set_config('app.alcance_total', 'empresas.localidades,planilla.grupos-de-pago', true)`,
      [cuenta.cuentaId, cuenta.empresaId],
    );
    return (await conexion.query<T>(sql)).rows;
  } finally {
    await conexion.query('rollback').catch(() => undefined);
    await conexion.end();
  }
}

beforeAll(async () => {
  propia = await darDeAltaCuenta(entorno, {
    nombre: 'Abonos propia',
    usuario: 'propietarioabonospropia',
    modulos: ['terceros', 'planilla'],
  });
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Abonos ajena',
    usuario: 'propietarioabonosajena',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(propia);
  deuda = (await crearDescuento(
    propia.propietario,
    prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' }),
  )) as DescuentoDePrueba;
  anticipo = (await crearDescuento(
    propia.propietario,
    prestamoDe(escenario, { clase: 'anticipo', cuota: '20.00', montoTotal: '100.00', autorizacionEscrita: false }),
  )) as DescuentoDePrueba;
});

/** Inserta un abono como propietario (sin RLS ni privilegios): la base decide si lo acepta. */
function insertarAbono(descuento: DescuentoDePrueba, cambios: Record<string, unknown> = {}) {
  const fila: Record<string, unknown> = {
    id: randomUUID(),
    empresa_id: propia.empresaId,
    descuento_id: descuento.id,
    localidad_id: descuento.localidadId,
    grupo_de_pago_id: descuento.grupoDePagoId,
    tipo: 'abono',
    forma: 'efectivo',
    fecha: '2026-03-10',
    monto: '50.00',
    motivo: 'El trabajador devolvió parte',
    recibido_por: 'Marta López',
    ...cambios,
  };
  const columnas = Object.keys(fila);
  return comoPropietario(
    `insert into planilla.abonos_y_reintegros (${columnas.join(', ')}) values (${columnas.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    Object.values(fila),
  );
}

describe('los checks de abonos y reintegros', () => {
  it('un abono en efectivo válido entra', async () => {
    await expect(insertarAbono(deuda)).resolves.toHaveLength(1);
  });

  it.each([
    ['abonos_forma_completa', { recibido_por: null }],
    ['abonos_forma_completa', { forma: 'deposito' }],
    ['abonos_forma_completa', { novedad_id: randomUUID() }],
    ['abonos_tipo_y_forma', { forma: 'cheque', movimiento_id: randomUUID(), recibido_por: null }],
    // En efectivo solo se reintegra lo retenido de un embargo (PL-EMB-2b).
    ['efectivo_solo_de_embargo', { tipo: 'reintegro' }],
    ['abonos_monto_positivo', { monto: '0.00' }],
    ['abonos_motivo_largo', { motivo: 'corto' }],
    [
      'abonos_termina_solo_el_abono',
      {
        tipo: 'reintegro',
        forma: 'en_planilla',
        termino_el_descuento: true,
        recibido_por: null,
        novedad_id: randomUUID(),
      },
    ],
    ['abonos_estado_y_anulacion', { estado: 'anulado' }],
  ])('rechaza el caso de %s', async (restriccion, cambios) => {
    await expect(insertarAbono(deuda, cambios)).rejects.toThrow(new RegExp(`${restriccion}|violates foreign key`));
  });

  it('el abono a un descuento que no es anticipo ni deuda lo rechaza el disparador', async () => {
    const otro = (await crearDescuento(
      propia.propietario,
      prestamoDe(escenario, { cuota: '10.00' }),
    )) as DescuentoDePrueba;
    await expect(insertarAbono(otro)).rejects.toThrow(/abono_de_descuento_no_condonable/);
  });

  it('un abono anulado no vuelve a vigente', async () => {
    const [abono] = await insertarAbono(anticipo);
    await comoPropietario(
      `update planilla.abonos_y_reintegros set estado = 'anulado', fecha_de_anulacion = '2026-03-11',
         motivo_de_anulacion = 'Se anotó por error' where id = $1`,
      [abono!.id],
    );
    await expect(
      comoPropietario(
        `update planilla.abonos_y_reintegros set estado = 'vigente', fecha_de_anulacion = null,
           motivo_de_anulacion = null where id = $1`,
        [abono!.id],
      ),
    ).rejects.toThrow(/abono_o_reintegro_anulado/);
  });
});

describe('los checks de la constancia y del plan en el descuento', () => {
  const cambiar = (id: string, asignacion: string) =>
    comoPropietario(`update planilla.descuentos_programados set ${asignacion} where id = $1`, [id]);

  it.each([
    ['descuentos_(deuda_con_subtipo|constancia_segun_la_clase)', 'deuda', 'subtipo_de_deuda = null'],
    ['descuentos_constancia_segun_la_clase', 'deuda', "subtipo_de_deuda = 'danos'"],
    ['descuentos_constancia_(segun_la_clase|completa)', 'deuda', "constancia_tipo = null, constancia_numero = 'X-1'"],
    ['descuentos_constancia_segun_la_clase', 'anticipo', "constancia_tipo = 'sentencia', constancia_numero = 'X-1'"],
    ['descuentos_constancia_completa', 'deuda', 'constancia_numero = null, constancia_fecha = null'],
    ['descuentos_constancia_numero_largo', 'deuda', `constancia_numero = '${'x'.repeat(61)}'`],
    ['descuentos_periodos_del_plan', 'anticipo', 'periodos_minimos_del_plan = null'],
    ['descuentos_periodos_del_plan', 'anticipo', 'periodos_minimos_del_plan = 4'],
    ['descuentos_periodos_del_plan', 'deuda', 'periodos_minimos_del_plan = 5'],
  ])('rechaza el caso de %s (%s)', async (restriccion, cual, asignacion) => {
    const descuento = cual === 'deuda' ? deuda : anticipo;
    await expect(cambiar(descuento.id, asignacion)).rejects.toThrow(new RegExp(restriccion));
  });
});

describe('seguridad por empresa y alcance de las tres vías', () => {
  it('otra empresa no ve los abonos', async () => {
    const consulta = 'select count(*)::int as cuantos from planilla.abonos_y_reintegros';
    const [propios] = await comoAplicacionConAlcance<{ cuantos: number }>(propia, consulta);
    const [ajenos] = await comoAplicacionConAlcance<{ cuantos: number }>(ajena, consulta);

    expect(propios!.cuantos).toBeGreaterThan(0);
    expect(ajenos!.cuantos).toBe(0);
  });

  it('el abono sigue al descuento cuando la persona cambia de localidad y de grupo (la app no necesita privilegios)', async () => {
    const [abono] = await insertarAbono(deuda);
    const otro = await prepararEscenario(propia);
    const trabajadorId = escenario.trabajadorId;
    await comoAplicacionConAlcance(
      propia,
      `do $$ begin
        perform planilla.ubicar_descuentos_de('${trabajadorId}'::uuid, '${otro.localidadId}'::uuid, '${otro.grupoDePagoId}'::uuid);
        if not exists (select 1 from planilla.abonos_y_reintegros
                        where id = '${abono!.id}' and localidad_id = '${otro.localidadId}' and grupo_de_pago_id = '${otro.grupoDePagoId}') then
          raise exception 'el abono no siguió al descuento';
        end if;
      end $$`,
    );
  });
});

describe('las funciones y el disparador nuevos no están abiertos a public', () => {
  it.each([
    'planilla.terminar_descuentos_cubiertos(uuid)',
    'planilla.reabrir_descuentos_cubiertos(uuid)',
    'planilla.proteger_abono_o_reintegro()',
    'planilla.proteger_causa_del_cierre()',
    'planilla.hay_descuentos_cerrados_despues_de(uuid)',
  ])('%s', async (funcion) => {
    const [fila] = await comoPropietario<{ abierta: boolean }>(
      `select has_function_privilege('public', $1::regprocedure, 'execute') as abierta`,
      [funcion],
    );
    expect(fila!.abierta).toBe(false);
  });
});
