import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_NOVEDADES, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { anotarJornada, crearCuadrilla, cuadrillaPropia, repartir } from './planilla-cuadrillas.soporte.js';
import { crearConceptoPorUnidad, crearPuesto } from './planilla-cuadrillas-revision.soporte.js';

/** Las filas de la tabla de §39.11 que dependen del sueldo y del destajo, y el aviso de unidades repetidas. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let porCaja: string;
let cuadrillaId: string;
const conSueldo = { tipoDePago: 'sueldo', salarioBase: '4000', unidadDelSalario: 'mes' };
const gente: Record<'sueldoQueCobra' | 'sueldoSinConcepto' | 'destajo' | 'jornal', string> = {
  sueldoQueCobra: '',
  sueldoSinConcepto: '',
  destajo: '',
  jornal: '',
};

async function darDeAlta(puesto: Record<string, unknown>): Promise<string> {
  const puestoId = await crearPuesto(cuenta, puesto);
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }, { condicion: { puestoId } }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  return alta.cuerpo.trabajador.id;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Filas del reparto',
    usuario: 'propietariofilascuad',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  porCaja = await crearConceptoPorUnidad(cuenta, 'CAJA_FILAS', '2.50');
  gente.sueldoQueCobra = await darDeAlta({ ...conSueldo, conceptos: [{ conceptoId: porCaja }] });
  gente.sueldoSinConcepto = await darDeAlta(conSueldo);
  gente.destajo = await darDeAlta({ tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null });
  gente.jornal = escenario.trabajadorId;
  cuadrillaId = await crearCuadrilla(cuenta, cuadrillaPropia(escenario, { conceptoDeUnidadesId: porCaja }));
});

const jornada = (fecha: string, cambios: { personas: number; unidades?: string }) =>
  anotarJornada(cuenta, { cuadrillaId, localidadId: escenario.localidadId, fecha, ...cambios });

const parte = (trabajadorId: string, unidades: string | null = null) => ({ trabajadorId, jornales: '1', unidades });

const novedadesDe = async (fecha: string) =>
  (await cuenta.propietario.get(`${RUTA_DE_NOVEDADES}?desde=${fecha}&hasta=${fecha}`)).cuerpo as Array<{
    trabajadorId: string;
    clase: string;
    cantidad: string;
  }>;

const formaDe = (respuesta: { cuerpo: any }) =>
  Object.fromEntries(
    respuesta.cuerpo.jornada.asistentes.map((a: { trabajadorId: string; sePagaPor: string }) => [
      a.trabajadorId,
      a.sePagaPor,
    ]),
  );

describe('las filas de la tabla del reparto', () => {
  it('con sueldo, las unidades se pagan si su condición tiene el concepto y si no quedan de control', async () => {
    const id = await jornada('2026-03-10', { personas: 2, unidades: '10' });

    const respuesta = await repartir(cuenta, id, {
      asistentes: [parte(gente.sueldoQueCobra, '4'), parte(gente.sueldoSinConcepto, '6')],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(formaDe(respuesta)).toEqual({ [gente.sueldoQueCobra]: 'tarea', [gente.sueldoSinConcepto]: 'sueldo' });
    expect((await novedadesDe('2026-03-10')).map((n) => [n.trabajadorId, n.clase, Number(n.cantidad)])).toEqual([
      [gente.sueldoQueCobra, 'unidades', 4],
    ]);
  });

  it('con sueldo y sin unidades queda en el reparto sin ninguna novedad', async () => {
    const id = await jornada('2026-03-11', { personas: 1 });

    const respuesta = await repartir(cuenta, id, { asistentes: [parte(gente.sueldoQueCobra)] });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(formaDe(respuesta)).toEqual({ [gente.sueldoQueCobra]: 'sueldo' });
    expect(await novedadesDe('2026-03-11')).toEqual([]);
  });

  it('quien cobra por tarea y no trae unidades no se puede repartir', async () => {
    const id = await jornada('2026-03-12', { personas: 1 });

    const respuesta = await repartir(cuenta, id, { asistentes: [parte(gente.destajo)] });

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('asistente_sin_tareas');
    expect(await novedadesDe('2026-03-12')).toEqual([]);
  });

  it('avisa de las unidades del mismo concepto que ya tenía ese día, sin detenerse', async () => {
    const aMano = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [
        { trabajadorId: gente.destajo, fecha: '2026-03-13', clase: 'unidades', conceptoId: porCaja, cantidad: '3' },
      ],
    });
    expect(aMano.estado, JSON.stringify(aMano.cuerpo)).toBe(201);
    const id = await jornada('2026-03-13', { personas: 1, unidades: '5' });

    const respuesta = await repartir(cuenta, id, { asistentes: [parte(gente.destajo, '5')] });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('unidades_ya_registradas');
  });
});
