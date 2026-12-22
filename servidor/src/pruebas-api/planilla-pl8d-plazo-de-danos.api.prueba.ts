/**
 * PL-8d, §37.19 (2, 3 y 8): la deuda por daños se descuenta en los períodos mínimos del plan (CT art. 99), por el
 * formulario, por Excel, al corregir y en la base; el finiquito pide el saldo completo.
 */
import { readFile } from 'node:fs/promises';
import ExcelJS from 'exceljs';
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  embargoDe,
  planillaConDias,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const CODIGO = 'danos_en_menos_planillas_del_minimo';
const PERIODOS = 'planilla.anticipos.periodos_minimos';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Plazo de daños',
    usuario: 'plazodedanos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  const clave = 'planilla.provisiones.indemnizacion';
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor: 'ninguna' });
});

const danos = (cambios: Record<string, unknown> = {}) =>
  prestamoDe(escenario, {
    clase: 'deuda_con_el_patrono',
    subtipoDeDeuda: 'danos',
    constanciaTipo: 'aceptacion_escrita',
    constanciaNumero: 'D-1',
    autorizacionEscrita: false,
    cuota: '800.00',
    montoTotal: '800.00',
    ...cambios,
  });

const crear = (cambios: Record<string, unknown> = {}) => cuenta.propietario.post(RUTA, danos(cambios));

describe('la deuda por daños por el formulario', () => {
  it.each([
    ['con la aceptación', {}],
    ['con sentencia', { constanciaTipo: 'sentencia', constanciaNumero: 'S-9-2026' }],
  ])('%s y sin la petición escrita, no se cobra en una sola planilla', async (_caso, cambios) => {
    const respuesta = await crear(cambios);

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe(CODIGO);
    expect(respuesta.cuerpo.error.mensaje).toContain('la cuota puede ser de hasta Q160.00');
  });

  it('el porcentaje sin la petición también se rechaza', async () => {
    const respuesta = await crear({ forma: 'porcentaje', cuota: null, porcentaje: '10' });

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe(CODIGO);
    expect(respuesta.cuerpo.error.mensaje).toContain('elija una cuota fija');
  });

  it('acepta la quinta parte, o la cuota entera con la petición escrita', async () => {
    const enCinco = await crear({ cuota: '160.00' });
    const pedido = await crear({ autorizacionEscrita: true });

    expect(enCinco.estado, JSON.stringify(enCinco.cuerpo)).toBe(201);
    expect(enCinco.cuerpo.periodosMinimosDelPlan).toBe(5);
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
  });

  it('corregir por encima del máximo se rechaza, también al subir el monto', async () => {
    const { id } = await crearDescuento(cuenta.propietario, danos({ cuota: '160.00' }));
    const corregir = (cambios: Record<string, unknown>) =>
      cuenta.propietario.put(`${RUTA}/${id}`, { ...danos(cambios), motivo: 'Se amplió el daño reclamado' });

    const sobreElMaximo = await corregir({ cuota: '200.00' });
    const subido = await corregir({ cuota: '200.00', montoTotal: '1000.00' });

    expect(sobreElMaximo.cuerpo.error.codigo, JSON.stringify(sobreElMaximo.cuerpo)).toBe(CODIGO);
    expect(subido.estado, JSON.stringify(subido.cuerpo)).toBe(200);
  });

  it('con diez períodos en la empresa la cuota llega hasta la décima parte', async () => {
    const fijar = (valor: unknown) => fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: PERIODOS, valor });
    await fijar(10);
    try {
      const respuesta = await crear({ cuota: '160.00' });

      expect(respuesta.cuerpo.error.mensaje, JSON.stringify(respuesta.cuerpo)).toContain('hasta Q80.00');
    } finally {
      await fijar(null);
    }
  });
});

describe('la deuda por daños por Excel', () => {
  it('rechaza la fila y señala la columna «Cuota»', async () => {
    const plantilla = await cuenta.propietario.get(`${RUTA}/plantilla`);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(plantilla.cuerpo as unknown as ExcelJS.Buffer);
    const hoja = libro.getWorksheet('Descuentos')!;
    const columnas = (hoja.getRow(1).values as string[]).slice(1);
    const codigo = (await cuenta.propietario.get(`/api/planilla/trabajadores/${escenario.trabajadorId}`)).cuerpo
      .trabajador.codigo;
    const fila: Record<string, unknown> = {
      Persona: codigo,
      Clase: 'Deuda con el patrono',
      Forma: 'Cuota por planilla',
      Cuota: 800,
      'Monto total': 800,
      'Empieza el': new Date(Date.UTC(2026, 2, 2)),
      'Subtipo de deuda': 'Daños',
      'Tipo de constancia': 'Aceptación escrita',
      'Número de constancia': 'D-2',
    };
    hoja.spliceRows(
      2,
      hoja.rowCount,
      columnas.map((titulo) => fila[titulo.replace(' *', '')] ?? null),
    );
    const contenido = Buffer.from(await libro.xlsx.writeBuffer());

    const respuesta = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'descuentos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido,
    });

    expect(JSON.stringify(respuesta.cuerpo)).toContain('la cuota puede ser de hasta Q160.00');
    expect(respuesta.cuerpo.errores?.[0], JSON.stringify(respuesta.cuerpo)).toMatchObject({ columna: 'Cuota' });
  });
});

describe('el finiquito de una deuda por daños', () => {
  it('pide el saldo completo, sin el plazo', async () => {
    const otro = await prepararPlanilla(cuenta, { condicion: { puestoId: escenario.puestoId } });
    const { id } = await crearDescuento(cuenta.propietario, {
      ...danos({ cuota: '160.00' }),
      trabajadorId: otro.trabajadorId,
    });
    await terminarYLiquidar(otro);

    const recibos = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${await finiquitoDe(otro)}/recibos`);
    const linea = (recibos.cuerpo[0].lineas as Array<Record<string, string>>).find(
      (una) => una.descuentoProgramadoId === id,
    )!;

    expect(Number(linea.monto) + Number(linea.pendienteNoDescontado)).toBe(800);
  });
});

const finiquitos = new Map<string, string>();
const finiquitoDe = async (escenarioDe: EscenarioDePlanilla) => finiquitos.get(escenarioDe.trabajadorId)!;

async function terminarYLiquidar(otro: EscenarioDePlanilla): Promise<void> {
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De daños',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  const planillaId = await planillaConDias(cuenta, { escenario: otro, semana: 0 });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Jornal de prueba' });
  const fin = '2026-03-08';
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${otro.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: fin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: otro.grupoDePagoId,
    desde: fin,
    hasta: fin,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  finiquitos.set(otro.trabajadorId, creada.cuerpo.id);
}

describe('la base repite la regla', () => {
  it('pide los períodos en los daños (5 o más) y los prohíbe en lo demás', async () => {
    const { id } = await crearDescuento(cuenta.propietario, danos({ cuota: '160.00' }));
    const prestamo = await crearDescuento(cuenta.propietario, prestamoDe(escenario));
    const poner = (descuentoId: string, periodos: number | null) =>
      enTransaccion(async (conexion) => {
        await conexion.query(
          'update planilla.descuentos_programados set periodos_minimos_del_plan = $2 where id = $1',
          [descuentoId, periodos],
        );
      });

    await expect(poner(id, null)).rejects.toThrow('descuentos_periodos_del_plan');
    await expect(poner(id, 4)).rejects.toThrow('descuentos_periodos_del_plan');
    await expect(poner(prestamo.id, 5)).rejects.toThrow('descuentos_periodos_del_plan');
    const embargo = await crearDescuento(cuenta.propietario, embargoDe(escenario));
    const sindical = await crearDescuento(cuenta.propietario, prestamoDe(escenario, { clase: 'cuota_sindical' }));
    await expect(poner(embargo.id, 5)).rejects.toThrow('descuentos_periodos_del_plan');
    await expect(poner(sindical.id, 5)).rejects.toThrow('descuentos_periodos_del_plan');
    await expect(poner(id, 5)).resolves.toBeUndefined();
  });

  it('la migración deja en 5 un daño anterior, aunque una planilla aprobada ya lo aplicara', async () => {
    const { id } = await crearDescuento(cuenta.propietario, danos({ cuota: '160.00' }));
    await cerrarSemana(1);
    const migracion = await readFile(
      new URL('../modulos/planilla/migraciones/0083_pl_8d_periodos_de_los_danos.sql', import.meta.url),
      'utf8',
    );
    let periodos = 0;

    await enTransaccion(async (conexion) => {
      await comoAntes(conexion);
      for (const sentencia of migracion.split('--> statement-breakpoint')) await conexion.query(sentencia);
      const { rows } = await conexion.query<{ periodos: number }>(
        'select periodos_minimos_del_plan as periodos from planilla.descuentos_programados where id = $1',
        [id],
      );
      periodos = rows[0]!.periodos;
    });

    expect(periodos).toBe(5);
  });
});

async function cerrarSemana(semana: number): Promise<void> {
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobadora',
    apellidos: 'Migraciones',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  const planillaId = await planillaConDias(cuenta, { escenario, semana });
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Jornal de prueba',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

/** Vuelve la tabla a como estaba antes de la 0083: el check viejo y los daños sin períodos. */
async function comoAntes(conexion: pg.Client): Promise<void> {
  const tabla = 'planilla.descuentos_programados';
  await conexion.query(`alter table ${tabla} drop constraint descuentos_periodos_del_plan`);
  await conexion.query(`alter table ${tabla} disable trigger proteger_descuento_aplicado`);
  await conexion.query(`update ${tabla} set periodos_minimos_del_plan = null where subtipo_de_deuda = 'danos'`);
  await conexion.query(`alter table ${tabla} enable trigger proteger_descuento_aplicado`);
  await conexion.query(
    `alter table ${tabla} add constraint descuentos_anticipo_con_periodos
       check ((clase = 'anticipo') = (periodos_minimos_del_plan is not null))`,
  );
}

/** Corre algo como propietario y lo deshace: la base de la prueba queda como estaba. */
async function enTransaccion(trabajo: (conexion: pg.Client) => Promise<void>): Promise<void> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await trabajo(conexion);
  } finally {
    await conexion.query('rollback');
    await conexion.end();
  }
}
