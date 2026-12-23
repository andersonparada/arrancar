import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as de5 from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';

/** PL-DIA-6a: corregir las labores, el total del grupo, lo que está por revisar y «Nadie trabajó». */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

const nueva = () => dias.nuevaCuadrilla(de.cuenta, de.escenario);
const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(de.escenario, datos);
const guardado = (cuerpo: unknown) => de5.guardado(de.cuenta.propietario, cuerpo);

async function corregido(diaId: string, cuerpo: unknown) {
  const respuesta = await de5.corregir(de.cuenta.propietario, diaId, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const tarjetasDe = (diaId: string) =>
  comoPropietario<{ id: string; vigente: boolean; total: string | null }>(
    `select id, vigente, total_del_grupo::text as total from planilla.tarjetas_del_dia
      where dia_id = $1 order by orden, vigente`,
    [diaId],
  );

const porGrupo = (personas: string[], total: string) =>
  dias.tarjeta(de.formas.porCaja, personas, { modoDeCantidad: 'total_del_grupo', totalDelGrupo: total });

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día y sus labores', 'propietariodiatarjetas');
}, 120_000);

describe('corregir las labores', () => {
  it('cambiar el total del grupo conserva la tarjeta y reparte de nuevo; quitarla la retira', async () => {
    const personas = de.gente.slice(1, 4);
    const cuerpo = dia({
      cuadrillaId: await nueva(),
      fecha: '2026-03-02',
      personas: personas.map((id) => dias.presente(id)),
      tarjetas: [porGrupo(personas, '100')],
    });
    const { diaId } = await guardado(cuerpo);
    const [antes] = await tarjetasDe(diaId);

    await corregido(diaId, de5.correccion(cuerpo, { tarjetas: [porGrupo(personas, '120')] }));

    expect(await tarjetasDe(diaId)).toEqual([{ id: antes!.id, vigente: true, total: '120.00' }]);
    expect((await de5.novedadesVigentes(diaId)).map((n) => Number(n.cantidad))).toEqual([40, 40, 40]);

    await corregido(diaId, de5.correccion(cuerpo, { tarjetas: [], version: 2 }));

    expect((await tarjetasDe(diaId)).map((t) => t.vigente)).toEqual([false]);
    const despues = await de5.novedadesVigentes(diaId);
    expect(despues.map((n) => n.clase)).toEqual(['dias', 'dias', 'dias']);
  });

  it('en un descanso, lo que estaba por revisar deja de valer y nace otro; «Nadie trabajó» lo quita todo', async () => {
    const persona = de.gente[5]!;
    const cuerpo = dia({ cuadrillaId: await nueva(), fecha: '2026-03-15', personas: [dias.presente(persona)] });
    const { diaId } = await guardado(cuerpo);
    const revisiones = () =>
      comoPropietario<{ vigente: boolean }>(
        'select vigente from planilla.revisiones_del_dia where dia_id = $1 order by vigente',
        [diaId],
      );

    await corregido(diaId, de5.correccion(cuerpo, { personas: [dias.presente(persona, { medioDia: true })] }));

    expect((await revisiones()).map((r) => r.vigente)).toEqual([false, true]);

    await corregido(diaId, de5.correccion(cuerpo, { personas: [], nadieTrabajo: true, version: 2 }));

    expect((await revisiones()).map((r) => r.vigente)).toEqual([false, false]);
    const abierto = await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/${diaId}`);
    expect(abierto.cuerpo).toMatchObject({ version: 3, nadieTrabajo: true, personas: [] });
  });
});
