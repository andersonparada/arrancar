import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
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
import { anotarJornada, crearCuadrilla, cuadrillaPropia, repartir } from './planilla-cuadrillas.soporte.js';
import {
  configurar,
  crearConceptoPorUnidad,
  crearPuesto,
  usuarioDeLocalidades,
} from './planilla-cuadrillas-revision.soporte.js';

/** El tope de un día por persona y fecha (S14), entre solicitudes separadas (§39.27). */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let mixto: string;
let localidadB: string;
let cuadrillaId: string;
let deB: ClienteApi;

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Tope de un día', usuario: 'propietariotopedia', modulos });
  escenario = await prepararPlanilla(cuenta);
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
  localidadB = (await prepararEscenario(cuenta)).localidadId;
  const puestoMixto = await crearPuesto(cuenta, { tipoDePago: 'mixto' });
  const porCaja = await crearConceptoPorUnidad(cuenta, 'CAJA_TOPE', '2.50');
  mixto = await darDeAlta({ puestoId: puestoMixto, localidadId: localidadB });
  cuadrillaId = await crearCuadrilla(
    cuenta,
    cuadrillaPropia(escenario, { puestoId: puestoMixto, conceptoDeUnidadesId: porCaja }),
  );
  deB = await usuarioDeLocalidades(entorno, cuenta, {
    nombre: 'TopeB',
    permisos: ['planilla.novedades.crear', 'planilla.novedades.ver'],
    localidadIds: [localidadB],
  });
});

async function darDeAlta(condicion: Record<string, unknown>): Promise<string> {
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }, { condicion }),
  );
  return alta.cuerpo.trabajador.id;
}

const campo = (novedad: object, claveDeIdempotencia?: string) =>
  cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades: [novedad], claveDeIdempotencia });
const dia = (fecha: string, cantidad = '1', trabajadorId = escenario.trabajadorId) => ({
  ...novedadDeDias(escenario, fecha, cantidad),
  trabajadorId,
});
const codigoDe = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const vigentes = async (fecha: string, trabajadorId = escenario.trabajadorId) =>
  comoPropietario<{ id: string }>(
    `select id from planilla.novedades where trabajador_id = $1 and fecha = $2 and estado = 'vigente'`,
    [trabajadorId, fecha],
  );
const jornada = (fecha: string, unidades?: string) =>
  anotarJornada(cuenta, { cuadrillaId, localidadId: escenario.localidadId, fecha, personas: 1, unidades });
const solo = (trabajadorId: string, cambios: object = {}) => ({
  asistentes: [{ trabajadorId, jornales: '1', ...cambios }],
});

describe('lo anotado a mano en solicitudes separadas', () => {
  it('no acepta un segundo día ni medio más sobre un día completo', async () => {
    const primero = await campo(dia('2026-03-03'));
    const otroDia = await campo(dia('2026-03-03'));
    const otroMedio = await campo(dia('2026-03-03', '0.5'));

    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(201);
    expect([otroDia.estado, codigoDe(otroDia)]).toEqual([400, 'novedad_invalida']);
    expect(otroDia.cuerpo.error.mensaje).toContain('horas extra');
    expect(otroMedio.estado).toBe(400);
    expect(await vigentes('2026-03-03')).toHaveLength(1);
  });

  it('acepta dos medios días y no un tercero', async () => {
    const estados = [];
    for (let vez = 0; vez < 3; vez += 1) estados.push((await campo(dia('2026-03-04', '0.5'))).estado);

    expect(estados).toEqual([201, 201, 400]);
  });

  it('lo anulado no cuenta', async () => {
    const primero = await campo(dia('2026-03-05'));
    await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${primero.cuerpo[0].id}/anular`, {});

    expect((await campo(dia('2026-03-05'))).estado).toBe(201);
  });

  it('con el día completo admite horas extra hasta la jornada máxima y unidades', async () => {
    await campo(dia('2026-03-06'));
    const horas = { ...dia('2026-03-06', '4'), clase: 'horas', conceptoId: escenario.conceptos.horasExtra };
    const unidades = { ...dia('2026-03-06', '12'), clase: 'unidades', conceptoId: escenario.conceptos.destajo };

    expect((await campo(horas)).estado).toBe(201);
    expect((await campo(unidades)).estado).toBe(201);
  });

  it('la misma clave de idempotencia devuelve lo ya registrado sin duplicar', async () => {
    const clave = 'a1b2c3d4-e5f6-4a1b-8c2d-0123456789ab';
    const primero = await campo(dia('2026-03-07'), clave);
    const repetido = await campo(dia('2026-03-07'), clave);

    expect(repetido.estado, JSON.stringify(repetido.cuerpo)).toBe(201);
    expect(repetido.cuerpo[0].id).toBe(primero.cuerpo[0].id);
    expect(await vigentes('2026-03-07')).toHaveLength(1);
  });

  it('cuenta lo de una localidad que quien anota no ve, sin nombrarla', async () => {
    const previo = await campo(dia('2026-03-09', '1', mixto));
    await comoPropietario('update planilla.novedades set localidad_id = $1 where id = $2', [
      escenario.localidadId,
      previo.cuerpo[0].id,
    ]);

    const respuesta = await deB.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades: [dia('2026-03-09', '1', mixto)] });

    expect([respuesta.estado, codigoDe(respuesta)], JSON.stringify(respuesta.cuerpo)).toEqual([
      400,
      'novedad_invalida',
    ]);
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain(escenario.localidadId);
  });

  it('de dos capturas a la vez solo entra una', async () => {
    const respuestas = await Promise.all([campo(dia('2026-03-10')), campo(dia('2026-03-10'))]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 400]);
    expect(await vigentes('2026-03-10')).toHaveLength(1);
  });
});

/** Una fila de la plantilla de novedades que intenta pagar otro jornal ese día. */
async function excelDeUnJornal(fecha: string): Promise<Buffer> {
  const codigo = (await cuenta.propietario.get(`/api/planilla/trabajadores/${escenario.trabajadorId}`)).cuerpo
    .trabajador.codigo;
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Novedades');
  hoja.addRow([
    'Persona',
    'Concepto',
    'Fecha del pago',
    'Monto',
    'Período de la prestación',
    'Observaciones',
    'Planilla',
  ]);
  hoja.addRow([codigo, 'Jornal', new Date(`${fecha}T00:00:00Z`), 1, null, null, null]);
  return Buffer.from(await libro.xlsx.writeBuffer());
}

describe('lo anotado a mano y el Excel', () => {
  it('por Excel no se anota otro día: solo lleva aguinaldo y Bono 14, y no guarda nada', async () => {
    const planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 6)).id;
    await campo(dia('2026-04-14'));

    const respuesta = await cuenta.propietario.subirImagen(
      'POST',
      `${RUTA_DE_PLANILLAS}/${planillaId}/novedades-excel/importar?ensayo=false`,
      {
        nombreArchivo: 'novedades.xlsx',
        tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        contenido: await excelDeUnJornal('2026-04-14'),
      },
    );

    expect(respuesta.cuerpo, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      guardado: false,
      errores: [{ columna: 'Concepto' }],
    });
    expect(await vigentes('2026-04-14')).toHaveLength(1);
  });
});

describe('lo anotado a mano y los repartos', () => {
  it('quien ya tiene el día a mano no entra al reparto', async () => {
    await campo(dia('2026-03-11'));

    const respuesta = await repartir(cuenta, await jornada('2026-03-11'), solo(escenario.trabajadorId));

    expect([respuesta.estado, codigoDe(respuesta)]).toEqual([400, 'asistente_ya_registrado']);
  });

  it.each([
    ['tarea', '2026-03-12'],
    ['dia_y_tarea', '2026-03-13'],
  ])('tras un reparto pagado como %s no se anota otro día, y volver a repartir sí se puede', async (forma, fecha) => {
    const id = await jornada(fecha, '10');
    const cuerpo = solo(mixto, { unidades: '10', sePagaPor: forma });
    const primero = await repartir(cuenta, id, cuerpo);

    const aMano = await campo(dia(fecha, '1', mixto));
    const otraVez = await repartir(cuenta, id, { ...cuerpo, repartidaEn: primero.cuerpo.jornada.repartidaEn });

    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    expect([aMano.estado, codigoDe(aMano)]).toEqual([400, 'novedad_invalida']);
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(200);
  });

  it('de una captura y un reparto a la vez solo entra uno', async () => {
    const id = await jornada('2026-03-14');

    const respuestas = await Promise.all([
      campo(dia('2026-03-14')),
      repartir(cuenta, id, solo(escenario.trabajadorId)),
    ]);

    expect(
      respuestas.filter((r) => r.estado < 300),
      JSON.stringify(respuestas.map((r) => r.cuerpo)),
    ).toHaveLength(1);
    expect(await vigentes('2026-03-14')).toHaveLength(1);
  });

  it('S-6: a quien solo reparte se le avisa de la ausencia sin decirle el motivo', async () => {
    const ausencia = { ...dia('2026-03-16'), clase: 'ausencia', conceptoId: null, motivoDeAusencia: 'injustificada' };
    expect((await campo(ausencia)).estado).toBe(201);
    const soloReparte = await usuarioDeLocalidades(entorno, cuenta, {
      nombre: 'Reparte',
      permisos: ['planilla.jornadas-de-cuadrilla.ver', 'planilla.jornadas-de-cuadrilla.repartir'],
      localidadIds: [escenario.localidadId],
    });

    const respuesta = await soloReparte.put(
      `/api/planilla/jornadas-de-cuadrilla/${await jornada('2026-03-16')}/reparto`,
      {
        repartidaEn: null,
        ...solo(escenario.trabajadorId),
      },
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('asistente_con_ausencia');
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain('injustificada');
  });
});
