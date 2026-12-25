/** PL-ASU-QA: la pantalla del día avisa el asueto o el descanso antes de marcar, y la planilla atiende a varios. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuadrilla, cuadrillaPropia } from './planilla-cuadrillas.soporte.js';
import * as atencion from './planilla-dias-atencion.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let cuadrillaId: string;

interface Persona {
  trabajadorId: string;
  presente: boolean;
  descanso?: string;
  asueto?: string;
}

async function pantalla(fecha: string): Promise<Persona[]> {
  const consulta = `cuadrillaId=${cuadrillaId}&localidadId=${de.escenario.localidadId}&fecha=${fecha}`;
  const respuesta = await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.personas as Persona[];
}

const marcados = (personas: Persona[]) => personas.filter((p) => p.presente);

async function guardar(fecha: string, personas: string[]): Promise<string> {
  const cuerpo = dias.cuerpoDelDia(de.escenario, {
    cuadrillaId,
    fecha,
    personas: personas.map((id) => dias.presente(id)),
    tarjetas: [dias.tarjeta(de.formas.porDia, personas)],
  });
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.diaId as string;
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'Aviso de asueto', 'propietarioasuqa');
  // Abierta todo el año: el medio asueto de diciembre también cuenta.
  cuadrillaId = await crearCuadrilla(de.cuenta, cuadrillaPropia(de.escenario, { vigenteHasta: null }));
}, 120_000);

describe('antes de marcar quién vino', () => {
  it('en asueto no viene nadie marcado y dice cuál es; en medio asueto y en un día corriente, todos', async () => {
    const asueto = await pantalla('2026-04-02');
    const medio = await pantalla('2026-12-24');
    const corriente = await pantalla('2026-04-14');

    expect(marcados(asueto)).toEqual([]);
    expect(asueto[0]).toMatchObject({ descanso: 'si', asueto: expect.stringContaining('Santo') });
    expect(marcados(medio)).toHaveLength(30);
    expect(medio[0]).toMatchObject({ descanso: 'mas_de_medio_dia' });
    expect(marcados(corriente)).toHaveLength(30);
    expect(corriente[0]).not.toHaveProperty('descanso');
  });

  it('marcando a cuatro en domingo quedan cuatro pendientes y ninguna falta, y se atienden una por una', async () => {
    const cuatro = de.gente.slice(1, 5);
    const domingo = await pantalla('2026-03-08');
    expect(marcados(domingo)).toEqual([]);
    expect(domingo[0]).toMatchObject({ descanso: 'si' });
    const diaId = await guardar('2026-03-08', cuatro);

    const { porAtender, quienAtiendeNoAprueba } = (await atencion.pendientes(de.cuenta.propietario)) as Awaited<
      ReturnType<typeof atencion.pendientes>
    > & { quienAtiendeNoAprueba: boolean };
    const deEseDia = porAtender.filter((p) => cuatro.includes(p.trabajadorId));

    expect(quienAtiendeNoAprueba).toBe(true);
    expect(deEseDia).toHaveLength(4);
    // La ventana del grupo muestra las horas que se pagarán a cada quien: su jornada entera.
    expect(deEseDia.map((p) => Number(p.horas))).toEqual([8, 8, 8, 8]);
    for (const { revisionId } of deEseDia) {
      const respuesta = await atencion.atender(de.cuenta.propietario, revisionId!, { atencion: 'pagada_con_recargo' });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    }
    expect(await atencion.novedadesDelDia(diaId)).toHaveLength(4);
    const guardado = await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/${diaId}`);
    expect(guardado.cuerpo.personas).toHaveLength(4);
  }, 120_000);
});

describe('la ventana manual', () => {
  it('no acepta fechas que todavía no llegan, y lo de El día dice quién lo paga', async () => {
    const [persona, delDia] = [de.gente[6]!, de.gente[7]!];
    await guardar('2026-03-15', [delDia]);
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 1);
    const [concepto] = (
      (await de.cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as {
        id: string;
        claveDeSistema: string | null;
      }[]
    ).filter((c) => c.claveDeSistema === 'trabajo_en_descanso_o_asueto');
    const anotar = (trabajadorId: string, fecha: string) =>
      de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
        novedades: [
          { trabajadorId, fecha, clase: 'horas_en_descanso_o_asueto', conceptoId: concepto!.id, cantidad: '8' },
        ],
      });

    const yaEnElDia = await anotar(delDia, '2026-03-15');
    const futura = await de.cuenta.propietario.post('/api/planilla/novedades/campo', {
      claveDeIdempotencia: crypto.randomUUID(),
      novedades: [
        {
          trabajadorId: persona,
          fecha: '2099-01-04',
          clase: 'horas_en_descanso_o_asueto',
          conceptoId: concepto!.id,
          cantidad: '8',
        },
      ],
    });

    expect(yaEnElDia.cuerpo.error?.mensaje).toContain('lo resuelve quien puede corregir días anotados');
    expect(futura.cuerpo.error?.codigo, JSON.stringify(futura.cuerpo)).toBe('trabajo_en_descanso_en_fecha_futura');
  }, 120_000);
});
