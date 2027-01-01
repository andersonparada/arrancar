/**
 * PL-8g: anular una condonación registrada por error (§37.20). Reabre la deuda, retira el par de novedades o da por
 * resuelto el pendiente de Contabilidad y queda en la auditoría como `anular`.
 */
import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS,
  crearDescuento,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const entorno = usarEntornoApi();
const MOTIVO = { motivo: 'La condonación se registró en la persona equivocada' };
const PERMISOS = [
  ...PERMISOS_BASE_DE_DESCUENTOS,
  'planilla.descuentos.ver',
  'planilla.descuentos.editar',
  'planilla.montos.ver',
  'planilla.anticipos.condonar',
];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let condona: ClienteApi;
let anula: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Anular condonacion',
    usuario: 'propietarioanulacondonacion',
    modulos: ['terceros', 'planilla', 'contabilidad'],
  });
  escenario = await prepararPlanilla(cuenta);
  await fijarElInicioDeLaEmpresa(cuenta, '2026-01-01');
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  condona = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Condona',
    permisos: PERMISOS,
  });
  anula = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Otra persona',
    apellidos: 'Que anula',
    permisos: PERMISOS,
  });
});

const fijar = (clave: string, valor: string | null) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: `planilla.anticipos.${clave}`, valor });

async function deudaCondonada(): Promise<{ id: string; condonacionId: string }> {
  const deuda = await crearDescuento(
    cuenta.propietario,
    prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' }),
  );
  const terminada = await condona.post(`${RUTA_DE_DESCUENTOS}/${deuda.id}/terminar`, MOTIVO);
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const lista = await condona.get(`${RUTA_DE_DESCUENTOS}/${deuda.id}/condonaciones`);
  return { id: deuda.id, condonacionId: lista.cuerpo[0].id };
}

const anular = (cliente: ClienteApi, { id, condonacionId }: { id: string; condonacionId: string }) =>
  cliente.post(`${RUTA_DE_DESCUENTOS}/${id}/condonaciones/${condonacionId}/anular`, MOTIVO);

const novedadesDe = (documento: string) =>
  comoPropietario<{ estado: string }>(
    'select estado from planilla.novedades where documento_de_origen_id = $1 order by estado',
    [documento],
  );

describe('anular una condonación', () => {
  it('reabre la deuda, retira el par de novedades y deja el rastro', async () => {
    await fijar('tratamiento_de_condonacion', 'ingreso_afecto_en_planilla');
    const deuda = await deudaCondonada();

    const respuesta = await anular(anula, deuda);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'vigente', saldo: '200.00' });
    expect(respuesta.cuerpo.advertencias.map((a: { codigo: string }) => a.codigo)).toEqual([
      'cobrar_lo_perdonado_se_puede_impugnar',
    ]);
    expect((await novedadesDe(deuda.condonacionId)).map((n) => n.estado)).toEqual(['anulada', 'anulada']);
    const rastro = await comoPropietario(`select 1 from core.auditoria where registro_id = $1 and accion = 'anular'`, [
      deuda.id,
    ]);
    expect(rastro).toHaveLength(1);
  });

  it('no se anula dos veces', async () => {
    const deuda = await deudaCondonada();
    await anular(anula, deuda);

    const otra = await anular(anula, deuda);

    expect(otra.cuerpo.error.codigo).toBe('condonacion_ya_anulada');
  });

  it('con bloquear quien condonó no la anula; con avisar queda el aviso', async () => {
    const deuda = await deudaCondonada();
    await fijar('separacion_de_funciones', 'bloquear');

    const bloqueada = await anular(condona, deuda);
    await fijar('separacion_de_funciones', 'avisar');
    const avisada = await anular(condona, deuda);

    expect(bloqueada.cuerpo.error.codigo).toBe('quien_condono_no_anula');
    expect(avisada.cuerpo.advertencias[0].codigo).toBe('anula_quien_condono');
  });

  it('la que esperaba al contador deja resuelto el pendiente de Contabilidad', async () => {
    await fijar('tratamiento_de_condonacion', 'solo_avisar');
    const deuda = await deudaCondonada();

    const respuesta = await anular(anula, deuda);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.advertencias[0].codigo).toBe('reversar_partida_manual');
    const hechos = await comoPropietario<{ nombre: string; estado: string }>(
      `select h.nombre, h.estado from contabilidad.hechos h
         join core.registro_de_eventos e on e.id = h.evento_id
        where e.datos->>'condonacionId' = $1 order by h.nombre`,
      [deuda.condonacionId],
    );
    expect(hechos.map((h) => h.estado)).toEqual(['sin_partida', 'sin_partida']);
  });

  it('la de bajar el monto lo devuelve al total', async () => {
    await fijar('tratamiento_de_condonacion', 'solo_avisar');
    const cambios = { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' };
    const deuda = await crearDescuento(cuenta.propietario, prestamoDe(escenario, cambios));
    const rebaja = await condona.put(`${RUTA_DE_DESCUENTOS}/${deuda.id}`, {
      ...prestamoDe(escenario, { ...cambios, montoTotal: '150.00' }),
      ...MOTIVO,
    });
    expect(rebaja.estado, JSON.stringify(rebaja.cuerpo)).toBe(200);
    const lista = await condona.get(`${RUTA_DE_DESCUENTOS}/${deuda.id}/condonaciones`);

    const respuesta = await anular(anula, { id: deuda.id, condonacionId: lista.cuerpo[0].id });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'vigente', montoTotal: '200.00', saldo: '200.00' });
  });
});

describe('cuando no se puede anular una condonación', () => {
  it('si hay otra posterior vigente, primero se anula esa', async () => {
    await fijar('tratamiento_de_condonacion', 'solo_avisar');
    const cambios = { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' };
    const deuda = await crearDescuento(cuenta.propietario, prestamoDe(escenario, cambios));
    const rebajar = (montoTotal: string) =>
      condona.put(`${RUTA_DE_DESCUENTOS}/${deuda.id}`, {
        ...prestamoDe(escenario, { ...cambios, montoTotal }),
        ...MOTIVO,
      });
    for (const montoTotal of ['150.00', '100.00']) {
      const respuesta = await rebajar(montoTotal);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    }
    const primera = (await condona.get(`${RUTA_DE_DESCUENTOS}/${deuda.id}/condonaciones`)).cuerpo as {
      id: string;
      monto: string;
    }[];
    const [laPrimera] = await comoPropietario<{ id: string }>(
      'select id from planilla.condonaciones where descuento_id = $1 order by creado_en limit 1',
      [deuda.id],
    );
    expect(primera).toHaveLength(2);

    const respuesta = await anular(anula, { id: deuda.id, condonacionId: laPrimera!.id });

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('condonacion_con_otra_posterior');
  });
});

describe('el cierre del mes con condonaciones sin planilla (A4)', () => {
  const avisoDelMes = async () => {
    const [anio, mes] = hoyEnGuatemala().split('-');
    const revision = await cuenta.propietario.post(`/api/contabilidad/periodos/${anio}/${Number(mes)}/revision`);
    expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
    const hallazgos = revision.cuerpo.hallazgos as { codigo: string; nivel: string; mensaje: string }[];
    return hallazgos.find(({ codigo }) => codigo === 'condonaciones_sin_planilla');
  };

  it('avisa con el conteo, sin montos, y deja de avisar al anularlas', async () => {
    await fijar('tratamiento_de_condonacion', 'ingreso_afecto_en_planilla');
    const deuda = await deudaCondonada();

    const aviso = await avisoDelMes();
    await anular(anula, deuda);

    expect(aviso).toMatchObject({ nivel: 'aviso', mensaje: 'Condonaciones del mes sin planilla aprobada: 1' });
    expect(await avisoDelMes()).toBeUndefined();
  });
});

describe('el relleno de los anulados por error de antes de PL-8g', () => {
  it('sale de la auditoría de su anulación', async () => {
    const deuda = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' }),
    );
    const anulada = await cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${deuda.id}/anular`, {
      motivo: 'Se registró por equivocación',
      causa: 'registro_por_error',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    // Como estaba antes de la 0084: la auditoría decía `errorDeRegistro` y la columna no existía.
    await comoPropietario(
      `update core.auditoria set anterior = anterior || '{"errorDeRegistro": true}'
        where recurso = 'planilla.descuentos' and registro_id = '${deuda.id}' and accion = 'anular'`,
      [],
    );
    const migracion = await readFile(
      new URL('../modulos/planilla/migraciones/0085_pl_8g_funciones.sql', import.meta.url),
      'utf8',
    );

    await comoPropietario(
      `alter table planilla.descuentos_programados disable trigger user;
       update planilla.descuentos_programados set anulado_por_error = false where id = '${deuda.id}';
       ${migracion.split('--> statement-breakpoint')[0]}
       alter table planilla.descuentos_programados enable trigger user;`,
      [],
    );

    const [fila] = await comoPropietario<{ error: boolean }>(
      'select anulado_por_error as error from planilla.descuentos_programados where id = $1',
      [deuda.id],
    );
    expect(fila!.error).toBe(true);
  });
});
