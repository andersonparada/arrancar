import { beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';
import {
  anotarJornada,
  crearCuadrilla,
  cuadrillaPropia,
  repartir,
  RUTA_DE_JORNADAS,
} from './planilla-cuadrillas.soporte.js';
import {
  configurar,
  crearConceptoPorUnidad,
  crearPuesto,
  usuarioDeLocalidades,
} from './planilla-cuadrillas-revision.soporte.js';

/** La revisión de `seguridad` de PL-CU (S-1 a S-4) y las protecciones de la base (§39.18). */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let localidadB: string;
let trabajadorB: string;
let otroDeA: string;
let jornadaId: string;
let planillaId: string;
let deB: ClienteApi;
let deA: ClienteApi;

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Seguridad cuadrillas', usuario: 'propietariosegcuad', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Seguridad ajena', usuario: 'propietariosegcuadaj', modulos });
  escenario = await prepararPlanilla(cuenta);
  const mixto = await crearPuesto(cuenta, { tipoDePago: 'mixto' });
  const porCaja = await crearConceptoPorUnidad(cuenta, 'CAJA_SEG', '2.50');
  localidadB = (await prepararEscenario(cuenta)).localidadId;
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador(
      { ...escenario, terceroId: await nuevaPersona(cuenta) },
      { condicion: { localidadId: localidadB, puestoId: mixto } },
    ),
  );
  trabajadorB = alta.cuerpo.trabajador.id;
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
  const altaDeA = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }, { condicion: { puestoId: mixto } }),
  );
  otroDeA = altaDeA.cuerpo.trabajador.id;
  const cuadrillaId = await crearCuadrilla(
    cuenta,
    cuadrillaPropia(escenario, { puestoId: mixto, conceptoDeUnidadesId: porCaja }),
  );
  planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 0)).id;
  jornadaId = await anotarJornada(cuenta, {
    cuadrillaId,
    localidadId: escenario.localidadId,
    fecha: '2026-03-03',
    unidades: '10',
  });
  const reparto = await repartir(cuenta, jornadaId, {
    asistentes: [
      { trabajadorId: escenario.trabajadorId, jornales: '1', unidades: '4' },
      { trabajadorId: trabajadorB, jornales: '1', unidades: '6', sePagaPor: 'tarea' },
    ],
  });
  expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(200);
  deB = await usuarioDeLocalidades(entorno, cuenta, {
    nombre: 'SoloB',
    permisos: ['planilla.novedades.crear', 'planilla.novedades.ver', 'planilla.planillas.ver'],
    localidadIds: [localidadB],
  });
  deA = await usuarioDeLocalidades(entorno, cuenta, {
    nombre: 'SoloA',
    permisos: ['planilla.jornadas-de-cuadrilla.ver', 'planilla.jornadas-de-cuadrilla.repartir'],
    localidadIds: [escenario.localidadId],
  });
});

const sesion = (una: CuentaDePrueba) => ({ cuentaId: una.cuentaId, empresaId: una.empresaId });

describe('lo que la base protege', () => {
  it('las funciones con privilegios del paso terminan su search_path en pg_temp', async () => {
    const filas = await comoPropietario<{ nombre: string; camino: string }>(
      `select p.proname as nombre, array_to_string(p.proconfig, ';') as camino from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'planilla' and p.prosecdef and p.proname = any($1)`,
      [
        [
          'planillas_de_la_fecha',
          'jornadas_pendientes_de_la_planilla',
          'repartos_de_la_planilla',
          'repartos_en_planilla',
          'proteger_jornada_de_cuadrilla',
          'proteger_asistente_de_jornada',
          'verificar_reparto_de_jornada',
          'registrado_en_la_fecha',
          'jornadas_anteriores_sin_repartir',
        ],
      ],
    );

    expect(filas).toHaveLength(9);
    expect(filas.filter((f) => !f.camino.endsWith('pg_temp'))).toEqual([]);
  });

  it('desde otra cuenta las funciones no devuelven nada', async () => {
    const preguntas: Array<[string, unknown[]]> = [
      ['select * from planilla.jornadas_pendientes_de_la_planilla($1)', [planillaId]],
      ['select * from planilla.repartos_de_la_planilla($1)', [planillaId]],
      ['select * from planilla.repartos_en_planilla($1)', [[jornadaId]]],
      ['select * from planilla.planillas_de_la_fecha($1, $2)', [[escenario.grupoDePagoId], '2026-03-03']],
      ['select * from planilla.registrado_en_la_fecha($1, $2, null, null)', [[trabajadorB], '2026-03-03']],
      ['select * from planilla.jornadas_anteriores_sin_repartir($1, $2)', [jornadaId, '2027-01-01']],
    ];

    for (const [sql, parametros] of preguntas) {
      expect(await comoAplicacion(sesion(ajena), { sql, parametros }), sql).toEqual([]);
    }
    const propias = await comoAplicacion(sesion(cuenta), {
      sql: 'select * from planilla.registrado_en_la_fecha($1, $2, null, null)',
      parametros: [[trabajadorB], '2026-03-03'],
    });
    expect(propias).toHaveLength(1);
  });

  it('la aplicación no borra jornadas ni asistentes, y un reparto sin sus novedades se rechaza', async () => {
    for (const sql of [
      'delete from planilla.jornadas_de_cuadrilla where id = $1',
      'delete from planilla.asistentes_de_jornada where jornada_id = $1',
    ]) {
      await expect(comoAplicacion(sesion(cuenta), { sql, parametros: [jornadaId] })).rejects.toThrow(
        /permiso|permission/,
      );
    }
    await expect(
      comoPropietario(
        `update planilla.novedades set estado = 'anulada'
          where documento_de_origen_id = $1 and trabajador_id = $2`,
        [jornadaId, trabajadorB],
      ),
    ).rejects.toThrow(/reparto_sin_sus_novedades|check/);
  });
});

describe('quien no ve todas las localidades', () => {
  it('S-1: el día que la persona cobró en otra localidad cuenta y no se dice dónde', async () => {
    const respuesta = await deB.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [{ ...novedadDeDias(escenario, '2026-03-03'), trabajadorId: trabajadorB }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('novedad_invalida');
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain(escenario.localidadId);
  });

  it('S-3: lee que otro repartió, sin saber qué cuadrilla', async () => {
    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);

    const ficha = await deB.get(`${RUTA_DE_PLANILLAS}/${planillaId}/cambios-desde-la-ultima`);
    const reparto = ficha.cuerpo.cambios?.find((c: { papel: string }) => c.papel === 'reparto_de_cuadrilla');

    expect(reparto, JSON.stringify(ficha.cuerpo)).toMatchObject({
      referenciaId: null,
      nombreDelTrabajador: 'Cuadrilla de otra localidad o grupo',
      reparto: { fecha: '2026-03-03', personas: 2 },
    });
    expect(JSON.stringify(ficha.cuerpo)).not.toContain('Carga ');
  });

  it('S-4: no rehace un reparto con personas que no ve y se le dice cuántas son', async () => {
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/volver-a-borrador`, {});

    const jornada = await deA.get(`${RUTA_DE_JORNADAS}/${jornadaId}`);
    const respuesta = await deA.put(`${RUTA_DE_JORNADAS}/${jornadaId}/reparto`, {
      repartidaEn: jornada.cuerpo.repartidaEn,
      asistentes: [
        { trabajadorId: escenario.trabajadorId, jornales: '1', unidades: '4' },
        { trabajadorId: otroDeA, jornales: '1', unidades: '6', sePagaPor: 'tarea' },
      ],
    });

    expect(jornada.cuerpo.asistentesQueNoVe).toBe(1);
    expect(jornada.cuerpo.asistentes).toHaveLength(1);
    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('reparto_fuera_de_alcance');
  });

  it('S-5 y pregunta 5: quien solo ve planillas recibe el conteo de las que no ve', async () => {
    const porRepartir = await anotarJornada(cuenta, {
      cuadrillaId: (await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${jornadaId}`)).cuerpo.cuadrillaId,
      localidadId: escenario.localidadId,
      fecha: '2026-03-04',
      personas: 1,
    });

    const delSoloB = await deB.get(`${RUTA_DE_PLANILLAS}/${planillaId}/jornadas-de-cuadrilla`);
    const delPropietario = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/jornadas-de-cuadrilla`);

    expect(delSoloB.cuerpo, JSON.stringify(delSoloB.cuerpo)).toMatchObject({ jornadas: [], fueraDeSuAlcance: 2 });
    expect(delPropietario.cuerpo.jornadas).toContainEqual(
      expect.objectContaining({ jornadaId: porRepartir, seVe: true }),
    );
  });
});
