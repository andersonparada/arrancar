/**
 * SABADO-2 por la API: un sábado anotado como corto se corrige al día completo cuando después rige «todo el día»
 * (`diseno-dia-de-la-cuadrilla.md` §6.4, paso 2).
 */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as dias from './planilla-dias.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
const HORARIOS = '/api/planilla/horarios-cortos';
const horario = { diaDeLaSemana: 6, modo: 'corto', horas: '4', vigenteDesde: '2026-01-01', motivo: 'Así se trabaja' };

describe('el día corto cuando empieza a regir «todo el día»', () => {
  it('la corrección sin horas cortas se acepta y cuenta el día sobre la jornada', async () => {
    const de = await dias.prepararElDia(entorno, 'El día completo', 'propietariodiacompleto');
    const api = de.cuenta.propietario;
    const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    await api.post(HORARIOS, horario);
    const personas = [dias.presente(de.gente[1]!)];
    const datos = { cuadrillaId, fecha: '2026-03-07', personas, horasDelDiaCorto: '4' };
    const guardado = await api.post(dias.RUTA_DE_DIAS, dias.cuerpoDelDia(de.escenario, datos));
    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(201);
    await api.post(HORARIOS, { ...horario, modo: 'todo_el_dia', horas: null, vigenteDesde: '2026-03-01' });
    const ruta = `${dias.RUTA_DE_DIAS}/${(guardado.cuerpo as { diaId: string }).diaId}`;

    const corregido = await api.put(ruta, {
      ...{ claveDeIdempotencia: randomUUID(), version: 1, motivo: 'Desde ese sábado se trabaja completo' },
      ...{ personas, tarjetas: [] },
    });

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect((await api.get(ruta)).cuerpo.horasDelDiaCorto).toBeNull();
    const [fila] = await comoPropietario<{ parte: string; causa: string | null; de_la_jornada: string | null }>(
      `select a.parte::text, a.causa_del_dia_incompleto as causa, a.parte_de_la_jornada::text as de_la_jornada
         from planilla.asistencias_del_dia a join planilla.dias_de_cuadrilla d on d.id = a.dia_id
        where d.cuadrilla_id = $1 and a.vigente`,
      [cuadrillaId],
    );
    expect(fila).toEqual({ parte: '1.0000', causa: null, de_la_jornada: null });
  });
});
