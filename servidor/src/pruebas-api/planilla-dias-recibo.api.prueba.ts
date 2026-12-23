/**
 * PL-DIA-11 por la API: el recibo con el detalle de lo trabajado y los días y horas del libro de salarios, con días
 * anotados en El día de la cuadrilla (incluido un medio día cortado por la lluvia y una tarea a destajo).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();

let de: dias.EscenarioDelDia;
let destajista: string;
let planillaId: string;

async function anotar(datos: { cuadrillaId: string; fecha: string; personas: unknown[]; tarjetas: unknown[] }) {
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, dias.cuerpoDelDia(de.escenario, datos));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

/** Lunes entero y martes a medio día por lluvia: la del jornal, con su labor por día; la de destajo, con sus cajas. */
async function anotarLaSemana(): Promise<void> {
  const conJornal = de.gente[1]!;
  const porHora = de.gente[2]!;
  const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
  const tarjetas = [
    dias.tarjeta(de.formas.porDia, [conJornal]),
    dias.tarjeta(de.formas.porCaja, [destajista], { orden: 2, renglones: [{ persona: destajista, cantidad: '60' }] }),
  ];
  const porLluvia = { medioDia: true, causaDelDiaIncompleto: 'lluvia' };
  const lunes = [conJornal, destajista, porHora].map((id) => dias.presente(id));
  const suHora = dias.tarjeta(de.formas.porHora, [porHora], {
    orden: 3,
    renglones: [{ persona: porHora, horas: '8' }],
  });
  await anotar({ cuadrillaId, fecha: '2026-03-02', personas: lunes, tarjetas: [...tarjetas, suHora] });
  const martes = [conJornal, destajista].map((id) => dias.presente(id, porLluvia));
  await anotar({ cuadrillaId, fecha: '2026-03-03', personas: martes, tarjetas });
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El recibo del día', 'propietariorecibodeldia');
  const puestoId = await crearPuesto(de.cuenta, { tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null });
  [destajista] = (await dias.darDeAltaVarias(de.cuenta, de.escenario, { cuantas: 1, puestoId })) as [string];
  await anotarLaSemana();
  planillaId = (await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0)).id;
  const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  const aprobador = await crearUsuarioConPermisos(entorno, de.cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Recibos',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    motivoSinDocumento: 'Documentos en trámite',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}, 180_000);

describe('el recibo y el libro con los días de cuadrilla', () => {
  it('el PDF de los recibos sale con el detalle', async () => {
    const respuesta = await de.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos.pdf`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((respuesta.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('el detalle de cada novedad pagada trae su fecha, su labor y el corte del día', async () => {
    const filas = await comoPropietario<{ fecha: string; labores: string[]; causa: string | null; parte: string }>(
      `select f.fecha::text as fecha, f.labores, f.causa, f.parte::text as parte
         from planilla.novedades n,
              set_config('app.empresa_id', n.empresa_id::text, true) as empresa,
              planilla.detalle_de_las_novedades(array[n.id]) f
        where n.trabajador_id = $1 order by f.fecha`,
      [destajista],
    );

    expect(filas).toEqual([
      expect.objectContaining({ fecha: '2026-03-02', causa: null }),
      { fecha: '2026-03-03', labores: [expect.stringMatching(/ · por caja$/)], causa: 'lluvia', parte: '0.5000' },
    ]);
  });

  it('el libro lleva los días y las horas de verdad trabajados, también a destajo', async () => {
    const libro = await de.cuenta.propietario.get(
      '/api/planilla/reportes/libro-de-salarios?desde=2026-01-01&hasta=2026-12-31',
    );
    expect(libro.estado, JSON.stringify(libro.cuerpo)).toBe(200);
    const filas = libro.cuerpo.filas as { diasLaborados: string; horasOrdinarias: string | null }[];

    const tiempos = filas.map((fila) => [fila.diasLaborados, fila.horasOrdinarias]).sort();
    // El jornal y el destajo cobran dos días y trabajaron uno y medio; la de horas, uno.
    expect(tiempos).toEqual([
      ['1.00', '8.00'],
      ['1.50', '12.00'],
      ['1.50', '12.00'],
    ]);
  });
});
