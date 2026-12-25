import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as cuadrillas from './planilla-cuadrillas.soporte.js';
import * as atencion from './planilla-dias-atencion.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';

/** PL-ASU: «Pagar con recargo» lo anotado en un domingo, y lo escrito a mano en «Novedades». */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

async function domingo(
  persona: string,
  fecha: string,
  { forma = de.formas.porDia, renglon = {} }: { forma?: string; renglon?: Record<string, unknown> } = {},
) {
  const cuerpo = dias.cuerpoDelDia(de.escenario, {
    cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
    fecha,
    personas: [dias.presente(persona)],
    tarjetas: [dias.tarjeta(forma, [persona], { renglones: [{ persona, ...renglon }] })],
  });
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const { diaId } = respuesta.cuerpo as { diaId: string };
  const { revisiones } = await atencion.personaDelDia(de.cuenta.propietario, diaId, persona);
  return { diaId, revisionId: revisiones[0]!.id };
}

const conRecargo = (revisionId: string, cuerpo: Record<string, unknown> = {}) =>
  atencion.atender(de.cuenta.propietario, revisionId, { atencion: 'pagada_con_recargo', ...cuerpo });

/** Calcula la semana y devuelve lo que la planilla paga por el domingo de cada persona. */
async function calcular(planilla: { id: string }) {
  const respuesta = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const lineas = await comoPropietario<{ trabajador_id: string; monto: string }>(
    `select r.trabajador_id, l.monto::text as monto
       from planilla.lineas_de_recibo l
       join planilla.recibos r on r.id = l.recibo_id and r.vigente
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1 and c.clave_de_sistema = 'trabajo_en_descanso_o_asueto'`,
    [planilla.id],
  );
  return new Map(lineas.map((linea) => [linea.trabajador_id, linea.monto]));
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día con recargo', 'propietariodiarecargo');
}, 120_000);

describe('pagar con recargo', () => {
  it('jornal, por hora y destajo: lo anotado llega a la planilla sin volver a escribirlo, una sola vez', async () => {
    const [jornal, hora, destajo] = [de.gente[1]!, de.gente[2]!, de.gente[3]!];
    const porDia = await domingo(jornal, '2026-03-08');
    const porHora = await domingo(hora, '2026-03-08', { forma: de.formas.porHora, renglon: { horas: '5' } });
    const porCaja = await domingo(destajo, '2026-03-08', { forma: de.formas.porCaja, renglon: { cantidad: '100' } });

    for (const { revisionId } of [porDia, porHora, porCaja]) {
      const respuesta = await conRecargo(revisionId);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    }
    const repetido = await conRecargo(porDia.revisionId);

    expect(repetido.cuerpo.error?.codigo).toBe('revision_ya_atendida');
    expect(await atencion.novedadesDelDia(porDia.diaId)).toMatchObject([
      { clase: 'horas_en_descanso_o_asueto', cantidad: '8.00', precio: '16.2500' },
    ]);
    // El costo de la labor se estima con lo mismo que paga la planilla.
    const [estimado] = await comoPropietario<{ aparte: string }>(
      `select r.pago_aparte_estimado::text as aparte
         from planilla.renglones_del_dia r join planilla.asistencias_del_dia a on a.id = r.asistencia_id
        where a.dia_id = $1 and r.vigente`,
      [porDia.diaId],
    );
    expect(estimado!.aparte).toBe('195.00');
    const pagado = await calcular(await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0));
    // Jornal de Q130: 8 h x Q16.25 x 1.5; 5 h x Q16.25 x 1.5 (la labor paga Q16); 100 cajas a Q2 más su mitad.
    expect([pagado.get(jornal), pagado.get(hora), pagado.get(destajo)]).toEqual(['195.00', '121.88', '300.00']);
  }, 120_000);

  it('lo ya marcado «Se pagó aparte» no se vuelve a pagar, ni las otras causas van con recargo', async () => {
    const persona = de.gente[4]!;
    const { revisionId } = await domingo(persona, '2026-03-15');
    await atencion.atender(de.cuenta.propietario, revisionId, {
      atencion: 'pagada_aparte',
      conceptoId: de.escenario.conceptos.bono,
      monto: '260',
    });

    const respuesta = await conRecargo(revisionId);

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('revision_ya_atendida');
  }, 60_000);
});

const comoRecargo = async (planillaId: string, pedida: { trabajadorId: string; fecha: string }) => {
  const [concepto] = await comoPropietario<{ id: string }>(
    `select c.id from planilla.conceptos c join planilla.condiciones x on x.empresa_id = c.empresa_id
      where x.id = $1 and c.clave_de_sistema = 'trabajo_en_descanso_o_asueto'`,
    [de.escenario.condicionId],
  );
  return novedadEn(planillaId, {
    ...pedida,
    clase: 'horas_en_descanso_o_asueto',
    conceptoId: concepto!.id,
    cantidad: '8',
  });
};

const novedadEn = (planillaId: string, novedad: Record<string, unknown>) =>
  de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, { novedades: [novedad] });

describe('el trabajo en descanso escrito en «Novedades»', () => {
  it('solo en su descanso o asueto, una vez, y nunca si ya está en El día', async () => {
    const [persona, delDia] = [de.gente[5]!, de.gente[6]!];
    await domingo(delDia, '2026-03-22');

    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 2);
    const domingoDe = (trabajadorId: string) => comoRecargo(planilla.id, { trabajadorId, fecha: '2026-03-22' });

    const entreSemana = await comoRecargo(planilla.id, { trabajadorId: persona, fecha: '2026-03-18' });
    const primera = await domingoDe(persona);
    const segunda = await domingoDe(persona);
    const yaEnElDia = await domingoDe(delDia);

    expect(entreSemana.cuerpo.error?.codigo).toBe('fecha_no_es_descanso_ni_asueto');
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(segunda.cuerpo.error?.codigo).toBe('trabajo_en_descanso_ya_anotado');
    expect(yaEnElDia.cuerpo.error?.codigo).toBe('trabajo_en_descanso_ya_anotado');
    expect((await calcular(planilla)).get(persona)).toBe('195.00');
  }, 120_000);

  it('no convive con un día común en ningún orden, y sus horas cuentan para las 12', async () => {
    const [primero, despues] = [de.gente[7]!, de.gente[8]!];
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 3);
    const fecha = '2026-03-29';
    const comun = (trabajadorId: string, clase: 'dias' | 'horas', cantidad: string) =>
      novedadEn(planilla.id, {
        trabajadorId,
        fecha,
        clase,
        cantidad,
        conceptoId: clase === 'dias' ? de.escenario.conceptos.jornal : de.escenario.conceptos.horasExtra,
      });

    expect((await comun(primero, 'dias', '1')).estado).toBe(201);
    const sobreElDia = await comoRecargo(planilla.id, { trabajadorId: primero, fecha });
    expect((await comoRecargo(planilla.id, { trabajadorId: despues, fecha })).estado).toBe(201);
    const diaEncima = await comun(despues, 'dias', '1');
    const demasiadas = await comun(despues, 'horas', '4.5');

    for (const respuesta of [sobreElDia, diaEncima, demasiadas]) {
      expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('novedad_invalida');
    }
    expect((await comun(despues, 'horas', '4')).estado).toBe(201);
    // Tampoco una jornada de cuadrilla le puede dar otro día en esa fecha.
    const { localidadId } = de.escenario;
    const cuadrillaId = await cuadrillas.crearCuadrilla(de.cuenta, cuadrillas.cuadrillaPropia(de.escenario));
    const jornadaId = await cuadrillas.anotarJornada(de.cuenta, { cuadrillaId, localidadId, fecha, personas: 1 });
    const reparto = await cuadrillas.repartir(de.cuenta, jornadaId, {
      asistentes: [{ trabajadorId: despues, jornales: '1' }],
    });
    expect(reparto.cuerpo.error?.codigo, JSON.stringify(reparto.cuerpo)).toBe('asistente_ya_registrado');
  }, 120_000);
});
