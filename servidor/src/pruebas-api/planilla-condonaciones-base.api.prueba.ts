/**
 * PL-8d, revisión (diseño de Planilla §37.10, pruebas 1, 2, 3 y 7): la tabla `planilla.condonaciones` en la base (checks, RLS
 * por empresa y alcance, cascada y privilegios) y las funciones que protegen dinero.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let descuento: { id: string; localidadId: string; grupoDePagoId: string };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Condonaciones',
    usuario: 'propietariocondonaciones',
    modulos: ['terceros', 'planilla'],
  });
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Condonaciones ajena',
    usuario: 'propietariocondajena',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.provisiones.indemnizacion',
    valor: 'ninguna',
  });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De funciones',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
  descuento = (await crearDescuento(
    cuenta.propietario,
    prestamoDe(escenario, { cuota: '50.00', montoTotal: '500.00' }),
  )) as typeof descuento;
});

const insertarCondonacion = (cambios: Record<string, unknown> = {}) => {
  const fila: Record<string, unknown> = {
    id: randomUUID(),
    empresa_id: cuenta.empresaId,
    descuento_id: descuento.id,
    localidad_id: descuento.localidadId,
    grupo_de_pago_id: descuento.grupoDePagoId,
    origen: 'terminar',
    fecha: '2026-03-10',
    monto: '10.00',
    motivo: 'Se le perdona una parte',
    tratamiento: 'solo_avisar',
    ...cambios,
  };
  const columnas = Object.keys(fila);
  const marcas = columnas.map((_, i) => `$${i + 1}`);
  return comoPropietario<{ id: string }>(
    `insert into planilla.condonaciones (${columnas.join(', ')}) values (${marcas.join(', ')}) returning id`,
    Object.values(fila),
  );
};

/** Una transacción de la aplicación con la empresa y el alcance dados, que siempre se deshace. */
async function comoUsuario<T>(
  empresa: CuentaDePrueba,
  alcanceTotal: string,
  consulta: (conexion: pg.Client) => Promise<T>,
): Promise<T> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(
      `select set_config('app.cuenta_id', $1, true), set_config('app.empresa_id', $2, true),
              set_config('app.alcance_total', $3, true), set_config('app.usuario_id', $4, true)`,
      [empresa.cuentaId, empresa.empresaId, alcanceTotal, randomUUID()],
    );
    return await consulta(conexion);
  } finally {
    await conexion.query('rollback').catch(() => undefined);
    await conexion.end();
  }
}

const visibles = (empresa: CuentaDePrueba, alcanceTotal: string) =>
  comoUsuario(empresa, alcanceTotal, async (conexion) => {
    const resultado = await conexion.query<{ n: number }>('select count(*)::int as n from planilla.condonaciones');
    return resultado.rows[0]!.n;
  });

const TODO = 'empresas.localidades,planilla.grupos-de-pago';

describe('la tabla de condonaciones', () => {
  it.each([
    ['condonaciones_origen_valido', { origen: 'otro' }],
    ['condonaciones_tratamiento_valido', { tratamiento: 'otro' }],
    ['condonaciones_monto_o_desconocido', { monto: '0.00' }],
    ['condonaciones_monto_o_desconocido', { monto: null }],
    ['condonaciones_motivo_largo', { motivo: 'corto' }],
    ['condonaciones_ingreso_segun_tratamiento', { tratamiento: 'ingreso_afecto_en_planilla' }],
  ])('rechaza el caso de %s', async (restriccion, cambios) => {
    await expect(insertarCondonacion(cambios)).rejects.toThrow(restriccion);
  });

  it('otra empresa no la ve, ni quien no tiene la localidad o el grupo del descuento', async () => {
    await insertarCondonacion();

    expect(await visibles(cuenta, TODO)).toBeGreaterThan(0);
    expect(await visibles(ajena, TODO)).toBe(0);
    expect(await visibles(cuenta, 'planilla.grupos-de-pago')).toBe(0);
    expect(await visibles(cuenta, 'empresas.localidades')).toBe(0);
  });

  it('la aplicación solo agrega y lee', async () => {
    const [fila] = await comoPropietario<{ privilegios: string }>(
      `select array_to_string(array_agg(p order by p), ',') as privilegios
         from unnest(array['select','insert','update','delete']) p
        where has_table_privilege('arrancar_app', 'planilla.condonaciones', p)`,
      [],
    );

    expect(fila!.privilegios).toBe('insert,select');
  });

  it('sigue al descuento cuando la persona cambia de localidad y de grupo, corriendo como la aplicación', async () => {
    const [creada] = await insertarCondonacion();
    const otro = await prepararEscenario(cuenta);

    const movida = await comoUsuario(cuenta, TODO, async (conexion) => {
      await conexion.query('select planilla.ubicar_descuentos_de($1, $2, $3)', [
        escenario.trabajadorId,
        otro.localidadId,
        otro.grupoDePagoId,
      ]);
      const sql = 'select localidad_id, grupo_de_pago_id from planilla.condonaciones where id = $1';
      return (await conexion.query(sql, [creada!.id])).rows;
    });

    expect(movida).toEqual([{ localidad_id: otro.localidadId, grupo_de_pago_id: otro.grupoDePagoId }]);
  });
});

const calcular = async (planillaId: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const aprobar = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Jornal de prueba' });

const reintegrar = async (descuentoId: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/reintegros`, {
    monto: '20.00',
    motivo: 'Se descontó de más en la planilla',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
};

const semanaDeHoy = () => Math.floor((Date.now() - Date.UTC(2026, 2, 2)) / (7 * 86_400_000));

describe('las funciones que protegen dinero', () => {
  it('una planilla calculada antes del reintegro no se aprueba sin recalcular, ni se anula la que lo respalda', async () => {
    const primera = await planillaConDias(cuenta, { escenario, semana: 0 });
    await calcular(primera);
    expect((await aprobar(primera)).estado).toBe(200);
    const deHoy = await planillaConDias(cuenta, { escenario, semana: semanaDeHoy() });
    await calcular(deHoy);
    const reintegroId = await reintegrar(descuento.id);
    const anular = () => aprobador.post(`${RUTA_DE_PLANILLAS}/${primera}/anular`, { motivo: 'Se calculó mal' });

    const sinTomar = await aprobar(deHoy);
    const conReintegro = await anular();

    expect(sinTomar.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    expect(conReintegro.cuerpo.error.codigo, JSON.stringify(conReintegro.cuerpo)).toBe('planilla_con_reintegro');
    const anulado = await cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${descuento.id}/reintegros/${reintegroId}/anular`,
      { motivo: 'Se registró por equivocación' },
    );
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect((await anular()).estado).toBe(200);
  });

  it.each([
    'planilla.novedades_de_descuentos_sin_tomar(uuid)',
    'planilla.hay_reintegros_sin_respaldo(uuid)',
    'planilla.lineas_de_novedades_de_descuentos_anuladas(uuid)',
    'planilla.resumen_para_declarar(date)',
  ])('%s no está abierta a public', async (funcion) => {
    const [fila] = await comoPropietario<{ abierta: boolean }>(
      `select has_function_privilege('public', $1::regprocedure, 'execute') as abierta`,
      [funcion],
    );

    expect(fila!.abierta).toBe(false);
  });
});
