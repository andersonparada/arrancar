import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as atencion from './planilla-dias-atencion.soporte.js';
import { correccion, corregir, guardado } from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';

/**
 * PL-DIA-8c: lo que cambia la oficina después de anotar el día llega al costo estimado de la siembra. Sin porcentaje
 * propio, el total lleva además las prestaciones que se provisionan (20.83 % del salario).
 */
const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let formas: { porCaja: string; porHora: string };
let persona: string;

/** La semana del 11 al 17 de mayo de 2026. */
const SEMANA_DEL_11_DE_MAYO = 10;

async function formaDelDeshije(cuerpo: Record<string, unknown>): Promise<string> {
  const labores = (await e.cuenta.propietario.get('/api/planilla/labores')).cuerpo as {
    id: string;
    nombre: string;
    formas: { id: string; forma: string; unidad: string | null }[];
  }[];
  const labor = labores.find(({ nombre }) => nombre === 'Deshije')!;
  const creada = await e.cuenta.propietario.post(`/api/planilla/labores/${labor.id}/formas`, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const formas = creada.cuerpo.formas as { id: string; forma: string; unidad: string | null }[];
  // Puede haber varias formas a destajo: la unidad las distingue.
  return formas.find(({ forma, unidad }) => forma === cuerpo.forma && unidad === (cuerpo.unidad ?? unidad))!.id;
}

async function ponerPrecio(formaDeLaborId: string, precio: string): Promise<void> {
  const puesto = await e.cuenta.propietario.post('/api/planilla/precios-de-labor', {
    formaDeLaborId,
    localidadId: null,
    precio,
    vigenteDesde: '2026-05-04',
    motivo: 'Precio de la temporada',
    acuerdoFirmadoEn: null,
  });
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
}

const enLaSiembra = (forma: string, renglon: Record<string, unknown> = {}) =>
  dias.tarjeta(forma, [persona], {
    lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]),
    renglones: [{ persona, ...renglon }],
  });

const cuerpoDe = (fecha: string, tarjeta: unknown) =>
  dias.cuerpoDelDia(e.escenario, {
    cuadrillaId: e.cuadrillaId,
    fecha,
    personas: [dias.presente(persona)],
    tarjetas: [tarjeta],
  });

async function estimado() {
  const { cuerpo } = await e.cuenta.propietario.get(`${RUTA_DE_CICLOS}/${e.cicloId}/costos`);
  const { salarial, bonificacion, total, laboresIncompletas } = cuerpo.manoDeObraEstimada;
  return { salarial, bonificacion, total, laboresIncompletas };
}

async function revisionDe(diaId: string): Promise<string> {
  return (await atencion.personaDelDia(e.cuenta.propietario, diaId, persona)).revisiones[0]!.id;
}

async function atendida(diaId: string, cuerpo: Record<string, unknown>): Promise<void> {
  const respuesta = await atencion.atender(e.cuenta.propietario, await revisionDe(diaId), cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'diarecalculo');
  await cultivos.jornalesDePlanilla(e.cuenta);
  persona = e.gente[1]!;
  formas = {
    porCaja: await formaDelDeshije({ forma: 'destajo', unidad: 'caja' }),
    porHora: await formaDelDeshije({ forma: 'hora', usaJornalDeLaPersona: false }),
  };
  await ponerPrecio(formas.porHora, '20');
}, 180_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

// Jornal de Q130, sin complemento ni factores de cargas. Séptimo de un sexto y bonificación de Q250 ÷ 30 por día.
describe('el costo estimado sigue a lo que se paga', () => {
  let lunes: string;
  let martes: string;
  let domingo: string;
  let cuerpoDelLunes: Record<string, unknown>;

  it('al anotar, lo que espera un dato o una revisión no está', async () => {
    cuerpoDelLunes = cuerpoDe('2026-05-11', enLaSiembra(formas.porCaja));
    lunes = (await guardado(e.cuenta.propietario, cuerpoDelLunes)).diaId;
    // 13 horas: 8 ordinarias y 4 extra se pagan; la quinta pasa del máximo y espera.
    martes = (
      await guardado(e.cuenta.propietario, cuerpoDe('2026-05-12', enLaSiembra(formas.porHora, { horas: '13' })))
    ).diaId;
    await guardado(e.cuenta.propietario, cuerpoDe('2026-05-13', enLaSiembra(e.deshije)));
    domingo = (await guardado(e.cuenta.propietario, cuerpoDe('2026-05-17', enLaSiembra(e.deshije)))).diaId;

    // Martes 8 × 20 + 4 × 20 × 1.5 = 280 y miércoles 130; × 7/6. Dos días de bonificación con su séptimo.
    expect(await estimado()).toEqual({
      salarial: '478.33',
      bonificacion: '19.44',
      total: '597.41',
      laboresIncompletas: 1,
    });
  });

  it('completar el precio y después la cantidad pone el costo del lunes', async () => {
    await ponerPrecio(formas.porCaja, '4');
    expect(await estimado()).toMatchObject({ salarial: '478.33', laboresIncompletas: 1 });

    const conCantidad = { ...cuerpoDelLunes, tarjetas: [enLaSiembra(formas.porCaja, { cantidad: '40' })] };
    const corregido = await corregir(e.cuenta.propietario, lunes, correccion(conCantidad));
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);

    // (160 + 280 + 130) × 7/6.
    expect(await estimado()).toEqual({
      salarial: '665.00',
      bonificacion: '29.17',
      total: '832.69',
      laboresIncompletas: 0,
    });
  });

  it('las horas pagadas como extra entran con su séptimo, y lo pagado aparte sin él ni bonificación', async () => {
    await atendida(martes, { atencion: 'pagada_como_extra' });
    // (160 + 310 + 130) × 7/6.
    expect(await estimado()).toMatchObject({ salarial: '700.00', bonificacion: '29.17' });

    await atendida(domingo, { atencion: 'pagada_aparte', conceptoId: e.escenario.conceptos.bono, monto: '250' });

    expect(await estimado()).toEqual({
      salarial: '950.00',
      bonificacion: '29.17',
      total: '1177.06',
      laboresIncompletas: 0,
    });
  });

  it('cuadra con lo que paga la planilla calculada de esa semana', async () => {
    const planilla = await crearPlanillaDeLaSemana(e.cuenta, e.escenario, SEMANA_DEL_11_DE_MAYO);
    const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;
    const calculada = await e.cuenta.propietario.post(`${ruta}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    const recibos = (await e.cuenta.propietario.get(`${ruta}/recibos`)).cuerpo as {
      trabajadorId: string;
      lineas: { codigo: string; monto: string; tipo: string }[];
    }[];
    const lineas = recibos.find((recibo) => recibo.trabajadorId === persona)!.lineas;
    const ingresos = lineas.filter(({ tipo }) => tipo === 'ingreso');
    const suma = (cuales: typeof lineas) => cuales.reduce((total, l) => total + Math.round(Number(l.monto) * 100), 0);
    const bonificacion = ingresos.filter(({ codigo }) => codigo === 'BONIF_INCENTIVO');

    // Jornal 130 + destajo 160 + horas 160 y 150 de extra + séptimo 100 + aparte 250.
    expect(suma(ingresos) - suma(bonificacion), JSON.stringify(ingresos)).toBe(95_000);
    expect(suma(bonificacion)).toBe(2_917);
  }, 90_000);

  it('«No se le dio trabajo» no carga costo a ninguna siembra: no hubo labor a la cual cargarlo', async () => {
    const puestoId = await crearPuesto(e.cuenta, { tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null });
    const [destajista] = await dias.darDeAltaVarias(e.cuenta, e.escenario, { cuantas: 1, puestoId });
    const antes = await estimado();
    const { diaId } = await guardado(
      e.cuenta.propietario,
      dias.cuerpoDelDia(e.escenario, {
        cuadrillaId: e.cuadrillaId,
        fecha: '2026-05-19',
        personas: [dias.presente(destajista!)],
        tarjetas: [],
      }),
    );
    const { asistenciaId } = await atencion.personaDelDia(e.cuenta.propietario, diaId, destajista!);

    const marcada = await atencion.sinTrabajo(e.cuenta.propietario, asistenciaId);

    expect(marcada.estado, JSON.stringify(marcada.cuerpo)).toBe(200);
    expect(await estimado()).toEqual(antes);
  }, 60_000);

  it('al poner el precio, lo que ya tenía cantidad entra al costo sin corregir ningún día', async () => {
    const forma = await formaDelDeshije({ forma: 'destajo', unidad: 'manojo' });
    const [una, otra] = [e.gente[2]!, e.gente[3]!];
    const antes = await estimado();
    for (const fecha of ['2026-05-25', '2026-05-26']) {
      const tarjeta = dias.tarjeta(forma, [una, otra], {
        lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]),
        renglones: [
          { persona: una, cantidad: '45' },
          { persona: otra, cantidad: '60' },
        ],
      });
      const personas = [dias.presente(una), dias.presente(otra)];
      const datos = { cuadrillaId: e.cuadrillaId, fecha, personas, tarjetas: [tarjeta] };
      await guardado(e.cuenta.propietario, dias.cuerpoDelDia(e.escenario, datos));
    }
    expect(await estimado()).toEqual({ ...antes, laboresIncompletas: 2 });

    await ponerPrecio(forma, '4');

    // Por fecha (45 + 60) × 4 = 420, ambos sobre el jornal, y 490 con el séptimo. Cuatro días de persona más de bonificación.
    expect(await estimado()).toEqual({
      salarial: '1930.00',
      bonificacion: '68.06',
      total: '2400.08',
      laboresIncompletas: 0,
    });
  }, 60_000);
});
