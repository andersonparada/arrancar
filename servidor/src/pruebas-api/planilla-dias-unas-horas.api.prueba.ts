import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as dias from './planilla-dias.soporte.js';

/** PL-DIA-19, parte corta: «Vino unas horas» y «Hoy no le tocaba». */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(de.escenario, datos);

async function guardado(cuerpo: unknown): Promise<string> {
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.diaId as string;
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'Unas horas', 'propietariounashoras');
}, 120_000);

describe('«Vino unas horas» y «Hoy no le tocaba»', () => {
  it('paga la proporción de las horas, no deja nada a quien no le tocaba y al abrir el día las devuelve', async () => {
    const [unas, noLeTocaba] = [de.gente[1]!, de.gente[2]!];
    const cuerpo = dia({
      cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
      fecha: '2026-03-02',
      personas: [
        dias.presente(unas, { horas: '5', causaDelDiaIncompleto: 'acordado' }),
        dias.presente(noLeTocaba, { situacion: 'no_le_tocaba' }),
      ],
      tarjetas: [dias.tarjeta(de.formas.porDia, [unas])],
    });

    const diaId = await guardado(cuerpo);

    const novedades = await comoPropietario<{ trabajador_id: string; clase: string; cantidad: string }>(
      `select n.trabajador_id, n.clase, n.cantidad from planilla.novedades n
         join planilla.asistencias_del_dia a on a.id = n.asistencia_del_dia_id
        where a.dia_id = $1 and n.estado = 'vigente'`,
      [diaId],
    );
    expect(novedades.map((n) => [n.trabajador_id, n.clase, Number(n.cantidad)])).toEqual([[unas, 'dias', 0.625]]);
    const abierto = (await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/${diaId}`)).cuerpo;
    const de_ = (id: string) => abierto.personas.find((p: { trabajadorId: string }) => p.trabajadorId === id);
    expect(de_(unas)).toMatchObject({ situacion: 'presente', horas: '5.00', medioDia: false });
    expect(de_(noLeTocaba)).toMatchObject({ situacion: 'no_le_tocaba', parte: '0.0000', horas: null });
  });

  it('rechaza «unas horas» junto con medio día o con horas extra', async () => {
    const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    for (const cambios of [{ medioDia: true }, { horasExtra: '1' }, { situacion: 'no_le_tocaba' }]) {
      const persona = dias.presente(de.gente[3]!, { horas: '5', ...cambios });
      const respuesta = await de.cuenta.propietario.post(
        dias.RUTA_DE_DIAS,
        dia({ cuadrillaId, fecha: '2026-03-03', personas: [persona] }),
      );
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    }
  });
});
