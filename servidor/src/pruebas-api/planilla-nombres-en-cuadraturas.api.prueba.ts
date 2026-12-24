/** DEMO-6g: Cuadraturas solo nombra a los trabajadores cuya ficha alcanza quien pregunta, contra la base real. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { ConsultasParaContabilidadDrizzle } from '../modulos/planilla/infraestructura/persistencia/consultas-para-contabilidad.drizzle.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { nuevaPersona, operadorDe, unidad } from './planilla-provisiones.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Nombres en cuadraturas',
    usuario: 'nombrescuadraturas',
    modulos: ['terceros', 'planilla'],
  });
});

describe('los nombres de los trabajadores para Contabilidad', () => {
  it('salen de la ficha y no de quien está fuera del alcance del usuario', async () => {
    const operador = await operadorDe(cuenta);
    const { escenario } = await nuevaPersona(cuenta);
    const consultas = new ConsultasParaContabilidadDrizzle();
    const nombres = (quien: Operador) =>
      unidad.ejecutar(quien, () => consultas.nombresDeTrabajadoresALaVista([escenario.terceroId]));

    const conAlcance = await nombres(operador);
    const sinAlcance = await nombres({ ...operador, esSuperacceso: false, recursosAlcanceTotal: [] });

    expect([...conAlcance.keys()]).toEqual([escenario.terceroId]);
    expect(sinAlcance.size).toBe(0);
  });
});
