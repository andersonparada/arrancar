import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { MOTIVO, finiquitoCalculado, prepararCifra, terminar } from './planilla-finiquito-dos-relaciones.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/** SUSP-1: el primer día de la incapacidad a jornal se paga solo, una vez, y deja de contar como suspendido. */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
let ordinariaId: string;

const FUENTE = 'Acuerdo de prueba primer día';

async function armarEmpresa(nombre: string, usuario: string) {
  const modulos = ['terceros', 'planilla', 'bancos', 'contabilidad'];
  const cuenta = await darDeAltaCuenta(entorno, { nombre, usuario, modulos });
  const escenario = await prepararPlanilla(cuenta);
  return armarContabilidadDePlanilla(entorno, { cuenta, escenario }, { nombre });
}

beforeAll(async () => {
  await prepararCifra(entorno, FUENTE);
  contabilidad = await armarEmpresa('Primer dia', 'primerdiaincap');
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

const incapacidad = (escenario: EscenarioDePlanilla, fecha: string, cantidad: string) => ({
  trabajadorId: escenario.trabajadorId,
  fecha,
  clase: 'ausencia',
  motivoDeAusencia: 'suspension_igss',
  cantidad,
});

/** Crea, calcula y aprueba la planilla de la semana `n` (la 0 empieza el 2 de marzo) con esas novedades. */
async function aprobarSemana(empresa: ContabilidadDePlanilla, n: number, novedades: object[]): Promise<string> {
  const { cuenta, escenario, aprobador } = empresa;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;
  const guardadas = await cuenta.propietario.post(`${ruta}/novedades`, { novedades });
  expect(guardadas.estado, JSON.stringify(guardadas.cuerpo)).toBe(201);
  await cuenta.propietario.post(`${ruta}/calcular`, {});
  const aprobada = await aprobador.post(`${ruta}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planilla.id;
}

const lineasDelPrimerDia = (empresaId = contabilidad.cuenta.empresaId) =>
  comoPropietario<{ planilla_id: string; fecha: string; cantidad: string }>(
    `select r.planilla_id, l.fecha::text as fecha, l.cantidad::text as cantidad
       from planilla.lineas_de_recibo l
       join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where l.empresa_id = $1 and c.clave_de_sistema = 'primer_dia_de_incapacidad'`,
    [empresaId],
  );

describe('primer día de la incapacidad a jornal', () => {
  it('sale en su línea, con su fecha', async () => {
    // Incapacidad del IGSS el martes 3 y el miércoles 4 de marzo.
    ordinariaId = await aprobarSemana(contabilidad, 0, [incapacidad(contabilidad.escenario, '2026-03-03', '2')]);

    expect(await lineasDelPrimerDia()).toEqual([
      expect.objectContaining({ planilla_id: ordinariaId, fecha: '2026-03-03' }),
    ]);
  });

  it('la complementaria de un día olvidado no lo vuelve a pagar', async () => {
    const { cuenta, escenario } = contabilidad;
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinariaId}/complementaria`, {});
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const ruta = `${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}`;
    const olvidado = {
      trabajadorId: escenario.trabajadorId,
      fecha: '2026-03-02',
      clase: 'dias',
      conceptoId: escenario.conceptos.jornal,
      cantidad: '1',
    };
    await cuenta.propietario.post(`${ruta}/novedades`, { novedades: [olvidado] });

    const calculada = await cuenta.propietario.post(`${ruta}/calcular`, {});

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    expect(await lineasDelPrimerDia()).toHaveLength(1);
    const aprobada = await contabilidad.aprobador.post(`${ruta}/aprobar`, MOTIVO);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });

  it('en las vacaciones del finiquito solo cuenta suspendido el día que no se pagó', async () => {
    await terminar(contabilidad, '2026-03-08');
    const finiquito = await finiquitoCalculado(contabilidad, { desde: '2026-03-08', hasta: '2026-03-08' });

    const ruta = `${RUTA_DE_PLANILLAS}/${finiquito}/computos-de-finiquito`;
    const computos = (await contabilidad.cuenta.propietario.get(ruta)).cuerpo as Array<Record<string, unknown>>;

    expect(computos.find((computo) => computo['prestacion'] === 'vacaciones')).toMatchObject({ diasSuspendidos: 1 });
  });

  it('el reporte de complementos no trae el primer día, que también guarda su fecha', async () => {
    const reporte = await contabilidad.cuenta.propietario.get(
      '/api/planilla/reportes/complementos?desde=2026-03-01&hasta=2026-03-31',
    );

    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    const fechas = (reporte.cuerpo.filas as { fecha: string }[]).map(({ fecha }) => fecha);
    expect(fechas).not.toContain('2026-03-03');
  });

  it('el comienzo anotado tarde no se paga si la semana siguiente ya pagó su primer día', async () => {
    const otra = await armarEmpresa('Comienzo tarde', 'comienzotarde');
    const { cuenta, escenario } = otra;
    const semana1 = await aprobarSemana(otra, 0, [novedadDeDias(escenario, '2026-03-02')]);
    await aprobarSemana(otra, 1, [incapacidad(escenario, '2026-03-09', '6')]);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${semana1}/complementaria`, {});
    const ruta = `${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}`;
    const tarde = { novedades: [incapacidad(escenario, '2026-03-03', '6')] };
    expect((await cuenta.propietario.post(`${ruta}/novedades`, tarde)).estado).toBe(201);

    const calculada = await cuenta.propietario.post(`${ruta}/calcular`, {});

    // La complementaria solo trae la incapacidad: sin primer día que pagar, no queda a quién calcularle.
    expect(calculada.cuerpo, JSON.stringify(calculada.cuerpo)).toMatchObject({
      error: { codigo: 'planilla_sin_recibos' },
    });
    expect((await lineasDelPrimerDia(cuenta.empresaId)).map(({ fecha }) => fecha)).toEqual(['2026-03-09']);
  });

  it('el comienzo anotado tarde se paga si la semana siguiente siguió la racha sin pagar nada de ella', async () => {
    const otra = await armarEmpresa('Racha sin pagar', 'rachasinpagar');
    const { cuenta, escenario } = otra;
    const semana1 = await aprobarSemana(otra, 0, [novedadDeDias(escenario, '2026-03-02')]);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${semana1}/complementaria`, {});
    const ruta = `${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}`;
    const tarde = { novedades: [incapacidad(escenario, '2026-03-03', '6')] };
    expect((await cuenta.propietario.post(`${ruta}/novedades`, tarde)).estado).toBe(201);
    // La semana siguiente ve la incapacidad anotada en el borrador: el lunes 9 es continuación y no lo paga.
    const resto = [incapacidad(escenario, '2026-03-09', '5'), novedadDeDias(escenario, '2026-03-14')];
    await aprobarSemana(otra, 1, resto);
    expect(await lineasDelPrimerDia(cuenta.empresaId)).toEqual([]);

    const calculada = await cuenta.propietario.post(`${ruta}/calcular`, {});

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    expect((await lineasDelPrimerDia(cuenta.empresaId)).map(({ fecha }) => fecha)).toEqual(['2026-03-03']);
  });

  it('el comienzo anotado tarde no se paga si la racha empezó en un asueto ya pagado', async () => {
    const otra = await armarEmpresa('Asueto primero', 'asuetoprimero');
    const { cuenta, escenario } = otra;
    // La semana del 30 de marzo: incapacidad desde el jueves santo, 2 de abril, que se paga como su primer día.
    const ordinaria = await aprobarSemana(otra, 4, [incapacidad(escenario, '2026-04-02', '2')]);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
    const ruta = `${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}`;
    const tarde = { novedades: [incapacidad(escenario, '2026-04-01', '1')] };
    expect((await cuenta.propietario.post(`${ruta}/novedades`, tarde)).estado).toBe(201);

    const calculada = await cuenta.propietario.post(`${ruta}/calcular`, {});

    expect(calculada.cuerpo, JSON.stringify(calculada.cuerpo)).toMatchObject({
      error: { codigo: 'planilla_sin_recibos' },
    });
    expect(await lineasDelPrimerDia(cuenta.empresaId)).toEqual([]);
  });

  it('la migración siembra el concepto en una empresa que ya tenía los suyos, con `_2` si el código está ocupado', async () => {
    const { empresaId } = contabilidad.cuenta;
    await comoPropietario(
      `update planilla.conceptos set clave_de_sistema = null, forma_de_calculo = 'monto_fijo'
        where empresa_id = $1 and clave_de_sistema = 'primer_dia_de_incapacidad'`,
      [empresaId],
    );
    const migracion = new URL('../modulos/planilla/migraciones/0207_susp1_primer_dia.sql', import.meta.url);
    const [siembra] = (await readFile(migracion, 'utf8')).split('--> statement-breakpoint');

    await comoPropietario(siembra!, []);

    const nuevos = await comoPropietario<{ codigo: string }>(
      `select codigo from planilla.conceptos where empresa_id = $1 and clave_de_sistema = 'primer_dia_de_incapacidad'`,
      [empresaId],
    );
    expect(nuevos).toEqual([{ codigo: 'PRIMER_DIA_INC_2' }]);
  });
});
