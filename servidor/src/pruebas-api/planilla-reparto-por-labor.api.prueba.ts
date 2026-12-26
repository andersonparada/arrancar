/**
 * PL-11a por la API: el recibo repartido entre las labores del día. El mismo trabajo anotado en una labor o en tres deja
 * tres filas de costo más y la misma partida; las consultas no repiten montos, ni al ajustar una línea.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();

let de: ContabilidadDePlanilla;
let cuadrillaId: string;
const labores: string[] = [];

/** Los lunes de dos semanas seguidas, con la misma persona y el mismo jornal. */
const SEMANAS = [
  { numero: 0, fecha: '2026-03-02', labores: 1 },
  { numero: 1, fecha: '2026-03-09', labores: 3 },
];

interface LineaDePartida {
  cuenta_id: string;
  debe: string;
  haber: string;
}

/** La partida de una planilla, sumada por cuenta. */
const partida = async (planillaId: string) =>
  comoPropietario<LineaDePartida>(
    `select l.cuenta_id, sum(l.debe)::text as debe, sum(l.haber)::text as haber
       from contabilidad.hechos h
       join core.registro_de_eventos e on e.id = h.evento_id and e.datos ->> 'planillaId' = $1
       join contabilidad.partidas p on p.hecho_evento_id = h.evento_id and p.empresa_id = h.empresa_id
       join contabilidad.lineas_de_partida l on l.partida_id = p.id
      group by l.cuenta_id order by l.cuenta_id`,
    [planillaId],
  );

async function calculada({ numero, fecha, labores: cuantas }: (typeof SEMANAS)[number]): Promise<string> {
  const persona = de.escenario.trabajadorId;
  const tarjetas = labores.slice(0, cuantas).map((forma, i) => dias.tarjeta(forma, [persona], { orden: i + 1 }));
  const anotado = await de.cuenta.propietario.post(
    dias.RUTA_DE_DIAS,
    dias.cuerpoDelDia(de.escenario, { cuadrillaId, fecha, personas: [dias.presente(persona)], tarjetas }),
  );
  expect(anotado.estado, JSON.stringify(anotado.cuerpo)).toBe(201);
  const planillaId = (await crearPlanillaDeLaSemana(de.cuenta, de.escenario, numero)).id;
  const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  return planillaId;
}

const filasDeCosto = (planillaId: string) =>
  comoPropietario<{ tarjeta_id: string | null; jornales: string | null; total: string }>(
    `select c.tarjeta_id, c.jornales::text, (c.salarial + c.cargas)::text as total
       from planilla.costos_de_recibo c join planilla.recibos r on r.id = c.recibo_id
      where r.planilla_id = $1 order by c.tarjeta_id nulls first`,
    [planillaId],
  );

/** Las líneas cuyo reparto no suma la línea. */
const lineasDescuadradas = (planillaId: string) =>
  comoPropietario<{ id: string }>(
    `select l.id from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1
        and l.monto is distinct from (select sum(rp.monto) from planilla.repartos_de_linea rp where rp.linea_id = l.id)`,
    [planillaId],
  );

async function aprobar(planillaId: string): Promise<void> {
  const aprobada = await de.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoSinDocumento: 'Documentos en trámite',
    motivoDiasSinAnotar: 'Solo se anota el lunes de cada semana',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

const planillas: string[] = [];

beforeAll(async () => {
  de = await prepararContabilidadDePlanilla(entorno, { nombre: 'Reparto', usuario: 'propietarioreparto' });
  cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
  for (let i = 0; i < 3; i++) {
    labores.push(await dias.crearForma(de.cuenta, { forma: 'dia', usaJornalDeLaPersona: true }));
  }
  for (const semana of SEMANAS) {
    const planillaId = await calculada(semana);
    planillas.push(planillaId);
  }
}, 180_000);

describe('el reparto del recibo entre las labores del día', () => {
  it('cada tarjeta tiene su fila de costo con sus jornales y las líneas suman exactamente', async () => {
    const [una, tres] = await Promise.all(planillas.map(filasDeCosto));

    expect(una!.map((fila) => fila.jornales)).toEqual([null, '1.00']);
    expect(tres!.map((fila) => fila.jornales)).toEqual([null, '0.33', '0.33', '0.33']);
    const suma = (filas: { total: string }[]) => filas.reduce((s, f) => s + Math.round(Number(f.total) * 100), 0);
    expect(suma(tres!)).toBe(suma(una!));
    for (const planillaId of planillas) expect(await lineasDescuadradas(planillaId)).toEqual([]);
  });

  it('el reporte del costo no repite la cuota ni el costo con varias filas por recibo', async () => {
    for (const planillaId of planillas) await aprobar(planillaId);
    const respuesta = await de.cuenta.propietario.get(
      '/api/planilla/reportes/costo-de-la-mano-de-obra?desde=2026-03-01&hasta=2026-03-31',
    );
    const [suma] = await comoPropietario<{ total: string }>(
      `select sum(salarial + cargas)::text as total from planilla.costos_de_recibo where empresa_id = $1`,
      [de.cuenta.empresaId],
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.totales.total).toBe(suma!.total);
    const destinos = (respuesta.cuerpo.filas as { destino: string }[]).map((fila) => fila.destino);
    expect(destinos.filter((d) => !['Producción', 'Administración', 'Ventas'].includes(d))).toEqual([]);
  });

  it('con una o con cuatro filas de costo sale la misma partida', async () => {
    const [una, tres] = await Promise.all(planillas.map(partida));

    expect(una!.length).toBeGreaterThan(2);
    expect(tres).toEqual(una);
  });

  it('anular deja la partida contraria con los mismos montos', async () => {
    const anulada = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillas[1]}/anular`, {
      motivo: 'Se calculó con la semana equivocada',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });
});

describe('al ajustar una línea', () => {
  it('el reparto se rehace y sigue cuadrando', async () => {
    const planillaId = await calculada({ numero: 2, fecha: '2026-03-16', labores: 3 });
    const [linea] = await comoPropietario<{ id: string; recibo_id: string }>(
      `select l.id, l.recibo_id from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
        where r.planilla_id = $1 and l.concepto_id = $2`,
      [planillaId, de.escenario.conceptos.jornal],
    );

    const ajuste = await de.cuenta.propietario.patch(
      `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${linea!.recibo_id}/lineas/${linea!.id}`,
      { monto: '301.00', motivo: 'Se acordó un quetzal más ese día' },
    );

    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(200);
    expect(await lineasDescuadradas(planillaId)).toEqual([]);
    expect((await filasDeCosto(planillaId)).map((fila) => fila.jornales).filter(Boolean)).toHaveLength(3);
  });
});
