import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as dias from './planilla-dias.soporte.js';

/** PL-DIA-10: a quién marca la propuesta, de qué día toma las labores y con qué se compara lo anotado. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let cuadrillaId: string;

interface Persona {
  trabajadorId: string;
  presente: boolean;
  nuevo?: true;
}

async function pantalla(fecha: string, cuadrilla = cuadrillaId) {
  const consulta = `cuadrillaId=${cuadrilla}&localidadId=${de.escenario.localidadId}&fecha=${fecha}`;
  const respuesta = await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

const marcados = (personas: Persona[]) => personas.filter((p) => p.presente);

async function guardar(fecha: string, datos: { personas: unknown[]; tarjetas?: unknown[]; nadieTrabajo?: boolean }) {
  const cuerpo = dias.cuerpoDelDia(de.escenario, { cuadrillaId, fecha, ...datos });
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'La propuesta del día', 'propietariopropuesta');
  cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
}, 120_000);

describe('el primer día de una cuadrilla', () => {
  it('si es la única de su finca y grupo marca a todos; si hay otra, a nadie', async () => {
    const sola = await pantalla('2026-03-09');
    expect(marcados(sola.personas)).toHaveLength(30);
    expect(sola.ultimoConGente).toBeNull();

    await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const compartida = await pantalla('2026-03-09');

    expect(compartida.personas).toHaveLength(30);
    expect(marcados(compartida.personas)).toEqual([]);
  });
});

describe('desde el segundo día', () => {
  it('propone quien vino, las labores aunque después nadie trabajara y lo mayor anotado', async () => {
    const [uno, dos, tres] = de.gente as [string, string, string];
    const renglones = [
      { persona: uno, cantidad: '40' },
      { persona: dos, cantidad: '55' },
    ];
    await guardar('2026-03-10', {
      personas: [dias.presente(uno), dias.presente(dos), { ref: tres, trabajadorId: tres, situacion: 'falto' }],
      tarjetas: [dias.tarjeta(de.formas.porCaja, [uno, dos], { renglones })],
    });
    await guardar('2026-03-11', { personas: [], nadieTrabajo: true });

    const despues = await pantalla('2026-03-12');

    expect(despues.ultimoConGente.fecha).toBe('2026-03-10');
    expect([...despues.ultimoConGente.personas].sort()).toEqual([uno, dos].sort());
    expect(despues.tarjetas).toHaveLength(1);
    expect(
      marcados(despues.personas)
        .map((p) => p.trabajadorId)
        .sort(),
    ).toEqual([uno, dos, tres].sort());
    const porCaja = despues.formas.find((f: { formaDeLaborId: string }) => f.formaDeLaborId === de.formas.porCaja);
    expect(porCaja.antes).toEqual({ porPersona: 55, total: 95, fecha: '2026-03-10' });
  });

  it('quien se contrató después del último día sale sin marcar', async () => {
    const puestoId = de.escenario.puestoId;
    const [nuevo] = await dias.darDeAltaVarias(de.cuenta, { ...de.escenario, puestoId }, { cuantas: 1, puestoId });
    const [uno] = de.gente as [string];
    // El alta de las pruebas empieza el 2 de marzo: el último día de esta otra cuadrilla es anterior.
    const otra = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const cuerpo = dias.cuerpoDelDia(de.escenario, {
      cuadrillaId: otra,
      fecha: '2026-03-02',
      personas: [dias.presente(uno)],
    });
    await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
    await dias.moverElIngreso(nuevo!, '2026-03-03');

    const despues = await pantalla('2026-03-13', otra);

    const suya = despues.personas.find((p: Persona) => p.trabajadorId === nuevo);
    expect(suya).toMatchObject({ presente: false, nuevo: true });
  });
});

describe('con una fecha anterior al primer día de la cuadrilla', () => {
  it('propone la gente de los días posteriores, sin marcar, y dice desde cuándo', async () => {
    const otra = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const [uno, dos] = de.gente as [string, string];
    const cuerpo = dias.cuerpoDelDia(de.escenario, {
      cuadrillaId: otra,
      fecha: '2026-03-20',
      personas: [dias.presente(uno), dias.presente(dos)],
    });
    expect((await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo)).estado).toBe(201);

    const antes = await pantalla('2026-03-05', otra);

    expect(antes.ultimoConGente).toBeNull();
    expect(antes.gentePosteriorDesde).toBe('2026-03-20');
    expect(antes.personas.map((p: Persona) => p.trabajadorId).sort()).toEqual([uno, dos].sort());
    expect(marcados(antes.personas)).toEqual([]);
    expect(antes.omitidas).toEqual([]);
    expect((await pantalla('2026-03-23', otra)).gentePosteriorDesde).toBeNull();
  });
});
