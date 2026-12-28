/**
 * SEP-2: justificar una falta es una sola operación. Repetirla (mala señal, dos personas o una lista vieja) no anota dos
 * permisos ni paga el día dos veces, y lo que pasa lo decide el estado real de la planilla. Jornal de Q128.00: la semana
 * completa, con el séptimo, son Q896.00.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import {
  apagarElComplemento,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const SEMANA_COMPLETA = 89_600;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;
let anotador: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;
let puestoId: string;

async function crear(ruta: string, cuerpo: object) {
  const respuesta = await cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

/** Lunes a viernes trabajados y falta el sábado, en la semana del 2 de marzo de 2026. */
async function semanaConFalta(): Promise<EscenarioDePlanilla & { faltaId: string }> {
  const de = await prepararPlanilla(cuenta, { condicion: { puestoId } });
  const trabajados = ['02', '03', '04', '05', '06'].map((dia) => novedadDeDias(de, `2026-03-${dia}`));
  const falta = {
    trabajadorId: de.trabajadorId,
    fecha: '2026-03-07',
    clase: 'ausencia',
    motivoDeAusencia: 'injustificada',
    cantidad: '1',
  };
  const creadas = await crear(`${RUTA_DE_NOVEDADES}/campo`, { novedades: [...trabajados, falta] });
  return { ...de, faltaId: creadas.at(-1).id };
}

const justificar = (faltaId: string, clave = randomUUID(), quien = cuenta.propietario) =>
  quien.post(`${RUTA_DE_NOVEDADES}/${faltaId}/justificar`, {
    motivo: 'permiso_con_goce',
    claveDeIdempotencia: clave,
  });

const ausenciasDe = (trabajadorId: string) =>
  comoPropietario<{ motivo: string; estado: string }>(
    `select motivo_de_ausencia as motivo, estado from planilla.novedades
      where trabajador_id = $1 and clase = 'ausencia' order by motivo_de_ausencia`,
    [trabajadorId],
  );

async function calcular(planillaId: string): Promise<void> {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function planillaCalculada(de: EscenarioDePlanilla): Promise<string> {
  const { id } = await crear(RUTA_DE_PLANILLAS, { grupoDePagoId: de.grupoDePagoId, ...semana(0) });
  await calcular(id);
  return id;
}

/** Jornal y séptimo que pagan estas planillas, en centavos. */
async function pagado(...planillaIds: string[]): Promise<number> {
  const [fila] = await comoPropietario<{ monto: number }>(
    `select coalesce(sum(round(l.monto * 100)), 0)::int as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = any($1) and (c.codigo = 'JORNAL' or c.clave_de_sistema = 'septimo_dia')`,
    [planillaIds],
  );
  return fila!.monto;
}

const JUSTIFICADA_SIN_PLANILLA = [
  { motivo: 'injustificada', estado: 'anulada' },
  { motivo: 'permiso_con_goce', estado: 'vigente' },
];

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Justificar faltas',
    usuario: 'propietariojustificar',
    modulos: ['terceros', 'planilla'],
  });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(700, { salarioBase: '128' }));
  puestoId = puesto.cuerpo.id;
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Justifica',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
  anotador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Anotador',
    apellidos: 'Campo',
    // Ve las planillas de todos los grupos, pero no tiene permiso de verlas ni de calcularlas.
    permisos: [
      'planilla.novedades.ver',
      'planilla.novedades.crear',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
}, 120_000);

describe('repetir «Justificar»', () => {
  it('con la misma clave responde lo mismo y con otra se rechaza: queda un solo permiso y se cobra una vez', async () => {
    const de = await semanaConFalta();
    const clave = randomUUID();

    const primera = await justificar(de.faltaId, clave);
    const reintento = await justificar(de.faltaId, clave);
    const otraPersona = await justificar(de.faltaId);

    expect(primera.cuerpo).toEqual({ caso: 'sin_planilla', planilla: null });
    expect(reintento.cuerpo).toEqual(primera.cuerpo);
    expect(otraPersona.cuerpo.error?.codigo).toBe('falta_ya_justificada');
    expect(await ausenciasDe(de.trabajadorId)).toEqual(JUSTIFICADA_SIN_PLANILLA);
    expect(await pagado(await planillaCalculada(de))).toBe(SEMANA_COMPLETA);
  });

  it('dos envíos a la vez anotan un solo permiso', async () => {
    const de = await semanaConFalta();

    const respuestas = await Promise.all([justificar(de.faltaId), justificar(de.faltaId)]);

    expect(respuestas.map(({ estado }) => estado < 300).sort()).toEqual([false, true]);
    expect(await ausenciasDe(de.trabajadorId)).toEqual(JUSTIFICADA_SIN_PLANILLA);
  });
});

describe('según el estado real de la planilla que tomó la falta', () => {
  it('aprobada: la falta queda y la complementaria paga el día una sola vez', async () => {
    const de = await semanaConFalta();
    const ordinaria = await planillaCalculada(de);
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/aprobar`, { motivoBajoMinimo: 'Acuerdo' });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const primera = await justificar(de.faltaId);
    const segunda = await justificar(de.faltaId);

    expect(primera.cuerpo).toMatchObject({ caso: 'cerrada', planilla: { id: ordinaria } });
    expect(segunda.cuerpo.error?.codigo).toBe('falta_ya_justificada');
    expect((await ausenciasDe(de.trabajadorId)).map(({ estado }) => estado)).toEqual(['vigente', 'vigente']);
    const { id } = await crear(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
    await calcular(id);
    expect(await pagado(ordinaria, id)).toBe(SEMANA_COMPLETA);
  });

  it('calculada: quien no puede devolverla no cambia nada; quien puede, la cambia entera', async () => {
    const de = await semanaConFalta();
    const planilla = await planillaCalculada(de);

    const sinPermiso = await justificar(de.faltaId, randomUUID(), anotador);

    expect(sinPermiso.cuerpo.error?.codigo).toBe('falta_en_planilla_calculada');
    expect(await ausenciasDe(de.trabajadorId)).toEqual([{ motivo: 'injustificada', estado: 'vigente' }]);

    const hecha = await justificar(de.faltaId);

    expect(hecha.cuerpo).toMatchObject({ caso: 'calculada', planilla: { id: planilla } });
    expect(await ausenciasDe(de.trabajadorId)).toEqual(JUSTIFICADA_SIN_PLANILLA);
    await calcular(planilla);
    expect(await pagado(planilla)).toBe(SEMANA_COMPLETA);
  });

  it('solo se justifica una falta sin justificar', async () => {
    const de = await semanaConFalta();
    const [dia] = await comoPropietario<{ id: string }>(
      `select id from planilla.novedades where trabajador_id = $1 and clase = 'dias' limit 1`,
      [de.trabajadorId],
    );

    expect((await justificar(dia!.id)).cuerpo.error?.codigo).toBe('no_es_una_falta_sin_justificar');
  });

  it('una falta de varios días no se justifica si uno de ellos ya tiene permiso', async () => {
    const { trabajadorId } = await prepararPlanilla(cuenta, { condicion: { puestoId } });
    const ausencia = { trabajadorId, clase: 'ausencia' };
    const permiso = { ...ausencia, fecha: '2026-03-06', motivoDeAusencia: 'permiso_con_goce', cantidad: '1' };
    const falta = { ...ausencia, fecha: '2026-03-05', motivoDeAusencia: 'injustificada', cantidad: '3' };
    await crear(`${RUTA_DE_NOVEDADES}/campo`, { novedades: [permiso] });
    const [creada] = await crear(`${RUTA_DE_NOVEDADES}/campo`, { novedades: [falta] });

    expect((await justificar(creada.id)).cuerpo.error?.codigo).toBe('falta_ya_justificada');
    expect(await ausenciasDe(trabajadorId)).toHaveLength(2);
  });
});
