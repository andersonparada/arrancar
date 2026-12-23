import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, embargoDe, recibosDe } from './planilla-descuentos.soporte.js';
import {
  limpiarEscenaDeAvisos,
  prepararEscenaDeAvisos,
  type EscenaDeAvisos,
} from './planilla-finiquito-embargo-avisos.soporte.js';
import {
  calcular,
  ordinariaAprobada,
  planillaDe,
  quienSoloVe,
  ubicacionDe,
} from './planilla-finiquito-embargo-ubicacion.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';

/** PL-8f, décima revisión (2026-12-22): el descuento vive en la ubicación de la ficha y ninguno se omite en silencio. */
const entorno = usarEntornoApi();
const MIGRACION = new URL(
  '../modulos/planilla/migraciones/0074_ubicacion_de_la_ficha_y_candado_del_finiquito.sql',
  import.meta.url,
);

let escena: EscenaDeAvisos;
let soloB: ClienteApi;
let soloA: ClienteApi;

beforeAll(async () => {
  escena = await prepararEscenaDeAvisos(entorno);
  soloB = await quienSoloVe(entorno, { cuenta: escena.cuenta, donde: escena.otra, apellidos: 'La localidad nueva' });
  soloA = await quienSoloVe(entorno, {
    cuenta: escena.cuenta,
    donde: escena.escenario,
    apellidos: 'La localidad vieja',
  });
});

afterAll(limpiarEscenaDeAvisos);

const orden = (trabajadorId: string, fecha: string) =>
  embargoDe(escena.escenario, {
    trabajadorId,
    clase: 'embargo_alimentos',
    enLaLiquidacion: 'hasta_el_limite',
    fechaDeInicio: fecha,
    fechaDeNotificacion: fecha,
  });

async function registrar(cuerpo: Record<string, unknown>) {
  const respuesta = await escena.cuenta.propietario.post(RUTA_DE_DESCUENTOS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const advertencias: Array<{ codigo: string }> = respuesta.cuerpo.advertencias ?? [];
  return { id: respuesta.cuerpo.id as string, codigos: advertencias.map(({ codigo }) => codigo) };
}

const enOtra = () => ({ localidad_id: escena.otra.localidadId, grupo_de_pago_id: escena.otra.grupoDePagoId });

const descuentosDeLosRecibos = async (planillaId: string): Promise<string[]> =>
  (await recibosDe(escena.cuenta.propietario, planillaId))
    .flatMap(({ lineas }) => lineas)
    .flatMap(({ descuentoProgramadoId }) => descuentoProgramadoId ?? []);

const planillaEnOtra = (semana: number, trabajadorId: string) =>
  planillaDe(escena, { donde: escena.otra, semana, trabajadorId });

describe('tras un reingreso en otra localidad y grupo', () => {
  it('las órdenes de antes y después del reingreso quedan en la ficha y las retiene quien solo ve la nueva', async () => {
    const { id } = escena.personas.porPagarConReingreso;
    const antes = await registrar(orden(id, '2026-03-28'));
    const despues = await registrar(orden(id, '2026-04-02'));
    expect([antes.codigos, despues.codigos]).toEqual([
      ['embargo_tras_aprobar_el_finiquito'],
      ['embargo_tras_aprobar_el_finiquito'],
    ]);
    expect(await ubicacionDe(antes.id)).toEqual(enOtra());
    expect(await ubicacionDe(despues.id)).toEqual(enOtra());

    const planillaId = await planillaEnOtra(5, id);
    const calculada = await calcular(soloB, planillaId);

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    expect((await descuentosDeLosRecibos(planillaId)).sort()).toEqual([antes.id, despues.id].sort());
  });

  it('el finiquito de la relación vieja, sin aprobar: el embargo entra y quien solo ve la vieja no lo calcula', async () => {
    const { id, fin } = await terminadoSinFiniquito('2026-03-13');
    const embargo = await registrar(orden(id, '2026-03-02'));
    expect(await ubicacionDe(embargo.id)).toEqual(enOtra());
    const creada = await escena.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escena.escenario.grupoDePagoId,
      desde: fin,
      hasta: fin,
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const planillaId = creada.cuerpo.id as string;

    const limitada = await calcular(soloA, planillaId);
    expect(limitada.cuerpo.error?.codigo, JSON.stringify(limitada.cuerpo)).toBe('planilla_fuera_de_alcance');

    const completa = await calcular(escena.cuenta.propietario, planillaId);
    expect(completa.estado, JSON.stringify(completa.cuerpo)).toBe(200);
    expect(await descuentosDeLosRecibos(planillaId)).toEqual([embargo.id]);
  });
});

/** Alguien que terminó en la semana 1, con su ordinaria aprobada sin finiquito, y reingresó en la otra localidad. */
async function terminadoSinFiniquito(fin: string): Promise<{ id: string; fin: string }> {
  const { propietario } = escena.cuenta;
  const id = await escena.nuevoTrabajador();
  const ruta = `/api/planilla/trabajadores/${id}`;
  const terminada = await propietario.post(`${ruta}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: fin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  await ordinariaAprobada(entorno, escena, { semana: 1, trabajadorId: id });
  const alta = altaDeTrabajador(escena.otra);
  const desde = '2026-04-01';
  const reingreso = await propietario.post(`${ruta}/relaciones`, {
    relacion: {
      ...alta.relacion,
      fechaDeInicio: desde,
      fechaDeFinEstimada: '2026-12-15',
      antiguedadDesde: desde,
      motivoDeLaAntiguedad: 'Contrato de temporada nuevo',
    },
    condicion: { ...alta.condicion, vigenteDesde: desde },
  });
  expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
  return { id, fin };
}

let trasladado: { id: string; embargoId: string; anticipoId: string };

/** Una persona que pasa de una localidad a otra el 16 de marzo, con un embargo y un anticipo de antes. */
async function trasladar(): Promise<typeof trasladado> {
  const id = await escena.nuevoTrabajador();
  const embargo = await registrar(orden(id, '2026-03-02'));
  const anticipo = await escena.cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: id,
    monto: '300.00',
    forma: 'efectivo_sin_banco',
    constancia: 'firma',
    pagador: 'Caja de la finca',
    cuota: '60.00',
    fecha: '2026-03-02',
  });
  expect(anticipo.estado, JSON.stringify(anticipo.cuerpo)).toBe(201);
  const condicion = { ...altaDeTrabajador(escena.otra).condicion, vigenteDesde: '2026-03-16' };
  const cambio = await escena.cuenta.propietario.post(`/api/planilla/trabajadores/${id}/condiciones`, condicion);
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBeLessThan(300);
  return { id, embargoId: embargo.id, anticipoId: anticipo.cuerpo.descuento.id as string };
}

describe('traslado sin terminar la relación', () => {
  it('el embargo y el anticipo de antes salen en la planilla de la localidad nueva', async () => {
    trasladado = await trasladar();
    const planillaId = await planillaEnOtra(2, trasladado.id);

    const calculada = await calcular(soloB, planillaId);

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    expect((await descuentosDeLosRecibos(planillaId)).sort()).toEqual(
      [trasladado.embargoId, trasladado.anticipoId].sort(),
    );
  });
});

const malUbicar = (descuentoId: string) =>
  comoPropietario('update planilla.descuentos_programados set localidad_id = $2 where id = $1', [
    descuentoId,
    escena.escenario.localidadId,
  ]);

describe('un descuento que quedó en otra ubicación', () => {
  it('quien no lo ve no puede calcular; quien ve todo lo calcula con su línea', async () => {
    await malUbicar(trasladado.embargoId);
    const planillaId = await planillaEnOtra(3, trasladado.id);

    const rechazada = await calcular(soloB, planillaId);
    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('planilla_fuera_de_alcance');
    expect(rechazada.cuerpo.error.mensaje).not.toMatch(/embargo/i);

    const completa = await calcular(escena.cuenta.propietario, planillaId);
    expect(completa.estado, JSON.stringify(completa.cuerpo)).toBe(200);
    expect(await descuentosDeLosRecibos(planillaId)).toContain(trasladado.embargoId);
  });

  it('la migración 0074 y la corrección lo devuelven a la ficha', async () => {
    const sentencia = readFileSync(MIGRACION, 'utf8')
      .split('--> statement-breakpoint')
      .find((parte) => parte.includes('UPDATE planilla.descuentos_programados'))!;
    await comoPropietario(sentencia, []);
    expect(await ubicacionDe(trasladado.embargoId)).toEqual(enOtra());

    await malUbicar(trasladado.embargoId);
    const corregido = await escena.cuenta.propietario.put(
      `${RUTA_DE_DESCUENTOS}/${trasladado.embargoId}`,
      orden(trasladado.id, '2026-03-02'),
    );
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(await ubicacionDe(trasladado.embargoId)).toEqual(enOtra());
  });

  it('la función que cuenta no la ejecuta `public` y sin empresa activa da cero', async () => {
    const firma = 'planilla.descuentos_vigentes_de(uuid[])';
    const [privilegio] = await comoPropietario<{ publica: boolean; aplicacion: boolean }>(
      `select has_function_privilege('public', $1, 'execute') as publica,
              has_function_privilege('arrancar_app', $1, 'execute') as aplicacion`,
      [firma],
    );
    const [conteo] = await comoPropietario<{ total: string }>(
      'select planilla.descuentos_vigentes_de(array[$1]::uuid[]) as total',
      [trasladado.id],
    );

    expect(privilegio).toEqual({ publica: false, aplicacion: true });
    expect(conteo?.total).toBe('0');
  });
});
