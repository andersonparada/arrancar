import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias, semana } from './planilla-planillas.soporte.js';
import {
  FIN_DOS,
  FIN_UNO,
  finiquitoCalculado,
  ordinaria,
  prepararCifra,
  recibosDelFiniquito,
  reingresar,
  terminar,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import { PERIODO, aprobar, calcular, conceptoBono14, preparar } from './planilla-doble-pago-de-prestaciones.soporte.js';

/**
 * PL-20b: la relación anterior y la que empezó después del cierre se liquidan en la MISMA planilla y el pago a mano es una
 * novedad de esa planilla, en el recibo de la segunda. Lo resta el cómputo de la primera.
 */
const entorno = usarEntornoApi();

/** Las semanas del 30 de noviembre y del 7 de diciembre de 2026. */
const [ULTIMA_DE_NOVIEMBRE, DICIEMBRE] = [39, 40];
const AGUINALDO = { prestacion: 'aguinaldo', periodo: '2025-12-01' };

async function ordinariaDeUnDia(contabilidad: ContabilidadDePlanilla, n: number, dia: string): Promise<void> {
  const { cuenta, escenario } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades: [novedadDeDias(escenario, dia)],
  });
  await calcular(contabilidad, planilla.id);
  const aprobada = await aprobar(contabilidad, planilla.id);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

interface Computo {
  prestacion: string;
  periodoDePrestacion: string;
  reciboId: string;
  calculado: string;
  yaPagado: string;
}

/** Los cómputos de un período por recibo, en el orden de las relaciones. */
async function computosDe(
  contabilidad: ContabilidadDePlanilla,
  finiquito: string,
  buscado: { prestacion: string; periodo: string },
): Promise<(Computo | undefined)[]> {
  const recibos = await recibosDelFiniquito(contabilidad, finiquito);
  const computos = (
    await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquito}/computos-de-finiquito`)
  ).cuerpo as Computo[];
  return recibos.map((recibo) =>
    computos.find(
      (c) =>
        c.reciboId === recibo.id && c.prestacion === buscado.prestacion && c.periodoDePrestacion === buscado.periodo,
    ),
  );
}

/** Todo lo que la planilla paga de la prestación de ese período, en centavos. */
async function totalPagado(
  contabilidad: ContabilidadDePlanilla,
  finiquito: string,
  buscado: { prestacion: string; periodo: string },
): Promise<number> {
  const recibos = await recibosDelFiniquito(contabilidad, finiquito);
  return recibos
    .flatMap(
      ({ lineas }) => lineas as unknown as { naturaleza: string; periodoDePrestacion: string | null; monto: string }[],
    )
    .filter((l) => l.naturaleza === buscado.prestacion && l.periodoDePrestacion === buscado.periodo)
    .reduce((suma, { monto }) => suma + Math.round(Number(monto) * 100), 0);
}

/** Crea el finiquito, registra en él (en borrador) el pago a mano y lo calcula. Devuelve su id. */
async function finiquitoConPago(
  contabilidad: ContabilidadDePlanilla,
  rango: { desde: string; hasta: string },
  pago: { concepto: string; periodo: string; fecha: string; monto: string },
): Promise<string> {
  const { cuenta, escenario } = contabilidad;
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    ...rango,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const finiquito = creada.cuerpo.id as string;
  const registrada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquito}/novedades`, {
    novedades: [
      {
        trabajadorId: escenario.trabajadorId,
        clase: 'monto',
        conceptoId: pago.concepto,
        periodoDePrestacion: pago.periodo,
        fecha: pago.fecha,
        monto: pago.monto,
      },
    ],
  });
  expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  await calcular(contabilidad, finiquito);
  return finiquito;
}

const TEMPORADAS = { desde: '2026-11-30', hasta: '2026-12-11' };

/** Terminó el 30 de noviembre sin finiquito, volvió el 7 de diciembre sin antigüedad y terminó el 11. */
async function dosTemporadas(usuario: string) {
  await prepararCifra(entorno, `Acuerdo de prueba ${usuario}`);
  const contabilidad = await prepararContabilidadDePlanilla(entorno, { nombre: 'Temporadas', usuario });
  await ordinariaDeUnDia(contabilidad, ULTIMA_DE_NOVIEMBRE, '2026-11-30');
  await terminar(contabilidad, '2026-11-30');
  await reingresar(contabilidad, { desde: semana(DICIEMBRE).desde });
  await ordinariaDeUnDia(contabilidad, DICIEMBRE, '2026-12-07');
  await terminar(contabilidad, '2026-12-11');
  // Un primer finiquito solo para saber cuánto corresponde; se elimina y se vuelve a crear con el pago.
  const tanteo = await finiquitoCalculado(contabilidad, TEMPORADAS);
  const [anterior] = await computosDe(contabilidad, tanteo, AGUINALDO);
  const eliminada = await contabilidad.cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${tanteo}`);
  expect(eliminada.estado, JSON.stringify(eliminada.cuerpo)).toBeLessThan(300);
  const lista = (await contabilidad.cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as {
    id: string;
    codigo: string;
  }[];
  const concepto = lista.find(({ codigo }) => codigo === 'AGUINALDO')!.id;
  const pago = { concepto, periodo: AGUINALDO.periodo, fecha: '2026-12-08', monto: anterior!.calculado };
  return { contabilidad, pago };
}

describe('el aguinaldo de la temporada anterior pagado a mano en el finiquito de las dos', () => {
  let escena: Awaited<ReturnType<typeof dosTemporadas>>;
  let finiquito: string;

  beforeAll(async () => {
    escena = await dosTemporadas('temporadasjuntas');
    finiquito = await finiquitoConPago(escena.contabilidad, TEMPORADAS, escena.pago);
  });

  it('el cómputo de la primera lo resta, el total del período es el que corresponde y se aprueba', async () => {
    const { contabilidad, pago } = escena;
    const [anterior] = await computosDe(contabilidad, finiquito, AGUINALDO);
    expect(anterior!.yaPagado).toBe(pago.monto);
    expect(await totalPagado(contabilidad, finiquito, AGUINALDO)).toBe(Math.round(Number(pago.monto) * 100));
    const aprobada = await aprobar(contabilidad, finiquito);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });
});

describe('el mismo pago por más de lo que corresponde', () => {
  it('aprobar pide el motivo de la prestación de más', async () => {
    const { contabilidad, pago } = await dosTemporadas('temporadasdemas');
    // Un centavo sobre el mínimo de la tolerancia (ENERO-1): hasta Q1.00 de más no pide motivo.
    const deMas = (Number(pago.monto) + 1.01).toFixed(2);
    const finiquito = await finiquitoConPago(contabilidad, TEMPORADAS, { ...pago, monto: deMas });
    const respuesta = await aprobar(contabilidad, finiquito);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('motivo_de_prestacion_de_mas_requerido');
  });
});

describe('dos relaciones que sí tocan el período, con la novedad en la segunda', () => {
  it('no baja el cómputo de la primera', async () => {
    const contabilidad = await preparar(entorno, {
      nombre: 'Seguidas',
      usuario: 'bonoseguidas',
      fuente: 'Acuerdo de prueba bono seguidas',
    });
    await ordinaria(contabilidad, 1);
    await terminar(contabilidad, FIN_DOS);
    const concepto = await conceptoBono14(contabilidad);
    const pago = { concepto, periodo: PERIODO, fecha: FIN_DOS, monto: '10.00' };
    const finiquito = await finiquitoConPago(contabilidad, { desde: FIN_UNO, hasta: FIN_DOS }, pago);
    const bono = { prestacion: 'bono_14', periodo: PERIODO };
    const restado = (await computosDe(contabilidad, finiquito, bono)).map((c) => c?.yaPagado);
    expect(restado).toEqual(['0.00', '10.00']);
  });
});
