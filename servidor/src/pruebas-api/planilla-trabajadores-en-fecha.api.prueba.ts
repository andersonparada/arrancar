/** La asistencia de un día solo lista a quien ese día tenía relación laboral (SEP-2). */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { altaDeTrabajador, prepararEscenario } from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const entorno = usarEntornoApi();

describe('trabajadores en una fecha', () => {
  it('no trae a quien todavía no había entrado', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'En fecha',
      usuario: 'propietarioenfecha',
      modulos: ['terceros', 'planilla'],
    });
    const alta = await cuenta.propietario.post(RUTA, altaDeTrabajador(await prepararEscenario(cuenta)));
    expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    const inicio: string = alta.cuerpo.relaciones[0].fechaDeInicio;
    const enFecha = async (fecha: string) =>
      (await cuenta.propietario.get(`${RUTA}?enFecha=${fecha}`)).cuerpo.map((t: { id: string }) => t.id);

    expect(await enFecha('2000-01-01')).toEqual([]);
    expect(await enFecha(inicio)).toEqual([alta.cuerpo.trabajador.id]);
  });
});
