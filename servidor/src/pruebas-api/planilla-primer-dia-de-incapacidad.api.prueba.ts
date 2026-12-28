import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { MOTIVO, finiquitoCalculado, prepararCifra, terminar } from './planilla-finiquito-dos-relaciones.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, prepararPlanilla } from './planilla-planillas.soporte.js';

/** SUSP-1: el primer día de la incapacidad a jornal se paga solo, una vez, y deja de contar como suspendido. */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
let ordinariaId: string;

const FUENTE = 'Acuerdo de prueba primer día';

beforeAll(async () => {
  await prepararCifra(entorno, FUENTE);
  const nombre = 'Primer dia';
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre,
    usuario: 'primerdiaincap',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  const escenario = await prepararPlanilla(cuenta);
  contabilidad = await armarContabilidadDePlanilla(entorno, { cuenta, escenario }, { nombre });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

/** Incapacidad del IGSS el martes 3 y el miércoles 4 de marzo. */
async function aprobarLaSemanaConIncapacidad(): Promise<string> {
  const { cuenta, escenario, aprobador } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const novedad = {
    trabajadorId: escenario.trabajadorId,
    fecha: '2026-03-03',
    clase: 'ausencia',
    motivoDeAusencia: 'suspension_igss',
    cantidad: '2',
  };
  const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;
  const guardadas = await cuenta.propietario.post(`${ruta}/novedades`, { novedades: [novedad] });
  expect(guardadas.estado, JSON.stringify(guardadas.cuerpo)).toBe(201);
  await cuenta.propietario.post(`${ruta}/calcular`, {});
  const aprobada = await aprobador.post(`${ruta}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planilla.id;
}

const lineasDelPrimerDia = () =>
  comoPropietario<{ planilla_id: string; fecha: string; cantidad: string }>(
    `select r.planilla_id, l.fecha::text as fecha, l.cantidad::text as cantidad
       from planilla.lineas_de_recibo l
       join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where l.empresa_id = $1 and c.clave_de_sistema = 'primer_dia_de_incapacidad'`,
    [contabilidad.cuenta.empresaId],
  );

describe('primer día de la incapacidad a jornal', () => {
  it('sale en su línea, con su fecha', async () => {
    ordinariaId = await aprobarLaSemanaConIncapacidad();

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

  it('la migración siembra el concepto en una empresa que ya tenía los suyos, con `_2` si el código está ocupado', async () => {
    const { empresaId } = contabilidad.cuenta;
    await comoPropietario(
      `update planilla.conceptos set clave_de_sistema = null, forma_de_calculo = 'monto_fijo'
        where empresa_id = $1 and clave_de_sistema = 'primer_dia_de_incapacidad'`,
      [empresaId],
    );
    const migracion = new URL('../modulos/planilla/migraciones/0203_susp1_primer_dia.sql', import.meta.url);
    const [siembra] = (await readFile(migracion, 'utf8')).split('--> statement-breakpoint');

    await comoPropietario(siembra!, []);

    const nuevos = await comoPropietario<{ codigo: string }>(
      `select codigo from planilla.conceptos where empresa_id = $1 and clave_de_sistema = 'primer_dia_de_incapacidad'`,
      [empresaId],
    );
    expect(nuevos).toEqual([{ codigo: 'PRIMER_DIA_INC_2' }]);
  });
});
