import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as atencion from './planilla-dias-atencion.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { PERIODO_DE_CONTINGENCIA, RUTA_DE_CONTINGENCIA } from './planilla-reportes-contingencia.soporte.js';

/** PL-DIA-6b: con qué concepto se paga aparte lo que quedó por revisar y cuánto es lo menos que manda la ley. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

const conceptoDeMonto = (naturaleza: string) => ({
  codigo: `MONTO_${naturaleza.toUpperCase()}`,
  nombre: `Monto de ${naturaleza}`,
  nombreEnRecibo: null,
  tipo: 'ingreso',
  naturaleza,
  formaDeCalculo: 'monto_fijo',
  referenciaDeProductividad: null,
  valor: '100',
  proporcional: true,
  baseDePorcentaje: null,
  conceptosBaseIds: [],
  unidad: null,
  ordenEnRecibo: 600,
  imprimir: true,
  activo: true,
});

async function domingoPorRevisar(persona: string, fecha: string, datos: { horasExtra?: string } = {}) {
  const cuerpo = dias.cuerpoDelDia(de.escenario, {
    cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
    fecha,
    personas: [dias.presente(persona, datos)],
    tarjetas: [dias.tarjeta(de.formas.porDia, [persona])],
  });
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const { diaId } = respuesta.cuerpo as { diaId: string };
  return (await atencion.personaDelDia(de.cuenta.propietario, diaId, persona)).revisiones[0]!.id;
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día pagado aparte', 'propietariodiaaparte');
}, 120_000);

describe('lo que se paga aparte', () => {
  const conConcepto = async (naturaleza: string) => {
    const respuesta = await de.cuenta.propietario.post('/api/planilla/conceptos', conceptoDeMonto(naturaleza));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return respuesta.cuerpo.id as string;
  };

  it('solo con conceptos de salario, ni al crearlo ni al señalarlo', async () => {
    const persona = de.gente[2]!;
    const revisionId = await domingoPorRevisar(persona, '2026-04-05');
    const reembolso = await conConcepto('reembolso');
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 4);
    const monto = { trabajadorId: persona, fecha: '2026-04-05', clase: 'monto', monto: '300', conceptoId: reembolso };
    await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades: [monto] });
    const [anotado] = await comoPropietario<{ id: string }>(
      `select id from planilla.novedades where trabajador_id = $1 and concepto_id = $2`,
      [persona, reembolso],
    );

    const nuevo = await atencion.atender(de.cuenta.propietario, revisionId, {
      atencion: 'pagada_aparte',
      conceptoId: reembolso,
      monto: '300',
    });
    const señalado = await atencion.atender(de.cuenta.propietario, revisionId, {
      atencion: 'pagada_aparte',
      novedadId: anotado!.id,
    });

    for (const respuesta of [nuevo, señalado]) {
      expect(respuesta.cuerpo.error?.mensaje, JSON.stringify(respuesta.cuerpo)).toContain('concepto de salario');
    }
  }, 60_000);

  it('menos de lo que toca por ley se guarda, se avisa y queda en la contingencia', async () => {
    const persona = de.gente[3]!;
    const revisionId = await domingoPorRevisar(persona, '2026-03-15');

    const respuesta = await atencion.atender(de.cuenta.propietario, revisionId, {
      atencion: 'pagada_aparte',
      conceptoId: de.escenario.conceptos.bono,
      monto: '1',
    });
    const contingencia = await de.cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}${PERIODO_DE_CONTINGENCIA}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [aviso] = respuesta.cuerpo.avisos as { codigo: string; mensaje: string }[];
    expect(aviso).toMatchObject({ codigo: 'pago_bajo_lo_de_ley' });
    expect(aviso!.mensaje).toMatch(/al menos Q\d+\.\d{2}/);
    const filas = contingencia.cuerpo.filas as { aviso: string }[];
    expect(filas.filter((f) => f.aviso === 'trabajo_pagado_bajo_lo_de_ley')).toHaveLength(1);
  }, 60_000);

  it('las horas extra del domingo también cuentan: pagarlo como 8 horas avisa y queda en la contingencia', async () => {
    const persona = de.gente[1]!;
    const pagar = async (revisionId: string, monto: string) => {
      const respuesta = await atencion.atender(de.cuenta.propietario, revisionId, {
        atencion: 'pagada_aparte',
        conceptoId: de.escenario.conceptos.bono,
        monto,
      });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      return respuesta.cuerpo.avisos as { codigo: string; mensaje: string }[];
    };
    const pisoDe = (avisos: { codigo: string; mensaje: string }[]) =>
      /al menos Q(\d+\.\d{2})/.exec(avisos.find(({ codigo }) => codigo === 'pago_bajo_lo_de_ley')!.mensaje)![1]!;
    const deOchoHoras = pisoDe(await pagar(await domingoPorRevisar(persona, '2026-03-22'), '1'));

    const conExtras = await domingoPorRevisar(persona, '2026-03-29', { horasExtra: '2' });
    const avisos = await pagar(conExtras, deOchoHoras);
    const contingencia = await de.cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}${PERIODO_DE_CONTINGENCIA}`);

    expect(Number(pisoDe(avisos))).toBeCloseTo((Number(deOchoHoras) * 10) / 8, 1);
    const [marcada] = await comoPropietario<{ bajo_lo_de_ley: boolean }>(
      `select bajo_lo_de_ley from planilla.revisiones_del_dia where id = $1`,
      [conExtras],
    );
    expect(marcada!.bajo_lo_de_ley).toBe(true);
    const filas = contingencia.cuerpo.filas as { aviso: string }[];
    expect(filas.some((f) => f.aviso === 'trabajo_pagado_bajo_lo_de_ley')).toBe(true);
  }, 60_000);
});
