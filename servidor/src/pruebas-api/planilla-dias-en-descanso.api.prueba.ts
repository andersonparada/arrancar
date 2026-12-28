/**
 * BONI-1: un día común anotado en asueto o descanso se guarda y se calcula, pero no se aprueba. Jornal de Q128.00 (Q16.00
 * la hora): con recargo el día son Q192.00. Semanas de lunes a domingo desde el 2 de marzo de 2026.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar, crearConceptoPorDia, crearConceptoPorUnidad } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;
let cajas: string;

const MOTIVOS = {
  motivoBajoMinimo: 'Acuerdo escrito con la persona',
  motivoSinIgss: 'Por inscribir',
  motivoSinDocumento: 'En trámite',
  motivoDiasSinAnotar: 'No trabajó',
};

const enLaPlanilla = (id: string, ruta: string, cuerpo: object = {}) =>
  cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/${ruta}`, cuerpo);

async function exito(id: string, ruta: string, cuerpo: object = {}) {
  const respuesta = await enLaPlanilla(id, ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

const dias = (fechas: string[], cantidad = '1') => fechas.map((fecha) => novedadDeDias(de, fecha, cantidad));

/** La planilla de la semana `n` con lo anotado, ya calculada. */
async function calculada(n: number, novedades: object[]) {
  const planilla = await crearPlanillaDeLaSemana(cuenta, de, n);
  const anotadas = await exito(planilla.id, 'novedades', { novedades });
  await exito(planilla.id, 'calcular');
  return { id: planilla.id, anotadas: anotadas as { fecha: string; aviso?: string }[] };
}

const porResolver = async (id: string) =>
  (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`)).cuerpo.diasEnDescanso as {
    fecha: string;
    esAsueto: boolean;
    personas: { horas: string; diferencia?: string }[];
  }[];

const resolver = (id: string, fecha: string, cambios: Record<string, unknown>) =>
  enLaPlanilla(id, 'dias-en-descanso', {
    fecha,
    motivo: 'Trabajó en día de descanso o asueto.',
    personas: [{ trabajadorId: de.trabajadorId }],
    accion: 'pagar_con_recargo',
    ...cambios,
  });

async function asuetoDeEmpresa(fecha: string, medioDia = false) {
  const asueto = await cuenta.propietario.post('/api/planilla/asuetos-de-empresa', {
    localidadId: null,
    fecha,
    nombre: `Feria del ${fecha}`,
    repeticion: 'unica',
    mes: null,
    dia: null,
    medioDia,
    activo: true,
  });
  expect(asueto.estado, JSON.stringify(asueto.cuerpo)).toBe(201);
}

async function pagado(planillaId: string, clave: string): Promise<string> {
  const [fila] = await comoPropietario<{ monto: string }>(
    `select coalesce(sum(l.monto), 0)::numeric(14,2)::text as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1 and c.clave_de_sistema = $2`,
    [planillaId, clave],
  );
  return fila!.monto;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Días en descanso',
    usuario: 'propietariodiascomunes',
    modulos: ['terceros', 'planilla'],
  });
  de = await prepararPlanilla(cuenta, { jornalDelPuesto: '128' });
  cajas = await crearConceptoPorUnidad(cuenta, 'CAJA_A_MANO', '2');
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.misma_persona', true);
}, 120_000);

describe('el día común en asueto o descanso', () => {
  it('se guarda con aviso, no deja aprobar y «Pagar con recargo» paga Q192.00 por el domingo', async () => {
    const semana = ['02', '03', '04', '05', '06', '07', '08'].map((dia) => `2026-03-${dia}`);
    const { id, anotadas } = await calculada(0, dias(semana));
    expect(anotadas.filter(({ aviso }) => aviso).map(({ fecha }) => fecha)).toEqual(['2026-03-08']);
    expect(await porResolver(id)).toMatchObject([
      { fecha: '2026-03-08', esAsueto: false, personas: [{ horas: '8.00' }] },
    ]);
    const rechazada = await enLaPlanilla(id, 'aprobar', MOTIVOS);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('dias_comunes_en_descanso');

    const resuelto = await resolver(id, '2026-03-08', {});

    expect(resuelto.cuerpo, JSON.stringify(resuelto.cuerpo)).toEqual({ resueltas: 1 });
    const planilla = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}`)).cuerpo;
    expect(planilla.estado).toBe('borrador');
    await exito(id, 'calcular');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('192.00');
    expect(await porResolver(id)).toEqual([]);
    await exito(id, 'aprobar', MOTIVOS);
  }, 120_000);

  it('«Descansó otro día» pide uno sin trabajo de esa semana; «No trabajó» quita el día', async () => {
    const semana = ['09', '10', '11', '12', '13', '15'].map((dia) => `2026-03-${dia}`);
    const { id } = await calculada(1, dias(semana));
    const conTrabajo = await resolver(id, '2026-03-15', { accion: 'descanso_otro_dia', otroDia: '2026-03-09' });
    expect(conTrabajo.cuerpo.error?.codigo, JSON.stringify(conTrabajo.cuerpo)).toBe('dia_comun_no_se_resuelve_asi');

    const movido = await resolver(id, '2026-03-15', { accion: 'descanso_otro_dia', otroDia: '2026-03-14' });

    expect(movido.estado, JSON.stringify(movido.cuerpo)).toBe(200);
    await exito(id, 'calcular');
    expect(await porResolver(id)).toEqual([]);

    const otra = await calculada(2, dias(['2026-03-16', '2026-03-22']));
    const sinTrabajar = await resolver(otra.id, '2026-03-22', { accion: 'no_trabajo' });
    expect(sinTrabajar.estado, JSON.stringify(sinTrabajar.cuerpo)).toBe(200);
    await exito(otra.id, 'calcular');
    expect(await porResolver(otra.id)).toEqual([]);
    expect(await pagado(otra.id, 'trabajo_en_descanso_o_asueto')).toBe('0.00');
  }, 120_000);

  it('a destajo, 100 cajas a Q2.00 en domingo pasan a Q300.00', async () => {
    const unidades = { ...novedadDeDias(de, '2026-03-29', '100'), clase: 'unidades', conceptoId: cajas };
    const { id } = await calculada(3, [unidades]);

    const resuelto = await resolver(id, '2026-03-29', {});

    expect(resuelto.estado, JSON.stringify(resuelto.cuerpo)).toBe(200);
    await exito(id, 'calcular');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('300.00');
  }, 120_000);

  it('un día pagado a Q150.00 por encima del jornal: con recargo son Q225.00', async () => {
    const corte = await crearConceptoPorDia(cuenta, 'CORTE', '150');
    const { id } = await calculada(6, [{ ...novedadDeDias(de, '2026-04-19'), conceptoId: corte }]);

    const resuelto = await resolver(id, '2026-04-19', {});

    expect(resuelto.estado, JSON.stringify(resuelto.cuerpo)).toBe(200);
    await exito(id, 'calcular');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('225.00');
  }, 120_000);

  it('en medio asueto, día y cajas: la mañana (Q64.00) queda común y solo el resto lleva recargo', async () => {
    await asuetoDeEmpresa('2026-04-22', true);
    const unidades = { ...novedadDeDias(de, '2026-04-22', '100'), clase: 'unidades', conceptoId: cajas };
    const { id } = await calculada(7, [novedadDeDias(de, '2026-04-22'), unidades]);

    const resuelto = await resolver(id, '2026-04-22', {});

    expect(resuelto.estado, JSON.stringify(resuelto.cuerpo)).toBe(200);
    await exito(id, 'calcular');
    // (Q128.00 + Q200.00 - Q64.00) x 1.5
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('396.00');
  }, 120_000);

  it('en asueto no vale otro día; lo ya aprobado sin recargo dice lo que faltó, y lo anotado tarde también', async () => {
    const semana = ['04-06', '04-07', '04-08', '04-09', '04-10'].map((dia) => `2026-${dia}`);
    const { id } = await calculada(5, dias(semana));
    await exito(id, 'aprobar', MOTIVOS);
    await asuetoDeEmpresa('2026-04-08');

    // Q128.00 como día común frente a Q192.00: faltan Q64.00.
    expect(await porResolver(id)).toMatchObject([{ fecha: '2026-04-08', personas: [{ diferencia: '64.00' }] }]);

    const complementaria = (await exito(id, 'complementaria')) as { id: string };
    await exito(complementaria.id, 'novedades', { novedades: dias(['2026-04-12']) });
    await exito(complementaria.id, 'calcular');
    const rechazada = await enLaPlanilla(complementaria.id, 'aprobar', MOTIVOS);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('dias_comunes_en_descanso');
  }, 120_000);

  it('el finiquito solo mira a quienes liquida: el domingo libre de otra persona no lo frena', async () => {
    const terceroId = await nuevaPersona(cuenta);
    const alta = altaDeTrabajador({ ...de, terceroId }, { relacion: { fechaDeInicio: '2026-05-04' } });
    const juan = await cuenta.propietario.post('/api/planilla/trabajadores', alta);
    expect(juan.estado, JSON.stringify(juan.cuerpo)).toBe(201);
    const trabajadorId = juan.cuerpo.trabajador.id as string;
    const suyos = ['04', '05', '06', '07', '08'].map((dia) => ({
      ...novedadDeDias(de, `2026-05-${dia}`),
      trabajadorId,
    }));
    await exito((await calculada(9, suyos)).id, 'aprobar', MOTIVOS);
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      fechaDeFin: '2026-05-09',
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const libre = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [novedadDeDias(de, '2026-05-10')],
    });
    expect(libre.estado, JSON.stringify(libre.cuerpo)).toBeLessThan(300);

    const creado = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: de.grupoDePagoId,
      desde: '2026-05-04',
      hasta: '2026-05-10',
    });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    await exito(creado.cuerpo.id, 'calcular');

    expect(await porResolver(creado.cuerpo.id)).toEqual([]);
    await exito(creado.cuerpo.id, 'aprobar', MOTIVOS);
  }, 120_000);
});
