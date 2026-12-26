import { describe, expect, it } from 'vitest';
import { armarCierres, conCosecha, operadorDeCierres as operador } from '../../../pruebas/armar-cierres.soporte.js';
import type { AjusteDevuelto, RecalculoDevuelto } from '../../puertos/devoluciones-de-variacion.js';
import { CerrarCiclo } from '../cierres/cerrar-ciclo.js';
import { avisoDeLoDevuelto } from './aviso-de-lo-devuelto.js';
import { ReabrirCiclo } from '../cierres/reabrir-ciclo.js';

/** Lo que Inventarios y la base responderían al devolver un ajuste de Q2.50 al ciclo. */
function devuelto(cicloId: string, fecha: string): AjusteDevuelto {
  return {
    ...{ ajusteId: 'nuevo', divisionId: 'division', tratamiento: 'desde_variacion', articuloId: 'urea' },
    ...{ cicloDeOrigenId: 'origen', cultivoDeOrigenId: 'maiz', claseDeOrigen: 'anual' },
    ...{ cicloNuevoId: cicloId, cultivoNuevoId: 'maiz', claseNueva: 'anual', destinoNuevoId: null },
    ...{ localidadId: 'localidad', fecha, montoCentavos: 250 },
  };
}

async function reabrirConDevolucion(verCostos: boolean) {
  const a = armarCierres();
  conCosecha(a);
  const cicloId = a.ciclo.id.valor;
  const pedidas: string[] = [];
  await new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId, solicitud: {}, vista: { verCostos: true } });
  a.dependencias.devoluciones = {
    pendientesDe: async () => [{ clase: 'ajuste_de_division', ajusteId: 'viejo', fecha: '2026-11-03' }],
    devolver: async (_pendiente, fecha) => {
      pedidas.push(fecha);
      return { recalculo: null, ajustes: [devuelto(cicloId, fecha)] };
    },
  };
  // Noviembre ya cerró; el mes del cierre sigue abierto.
  a.dependencias.fechas = {
    primerDiaAbierto: async (_o, fecha) => (fecha === '2026-11-03' ? '2026-12-01' : null),
  };
  const vista = { verCostos };
  const respuesta = await new ReabrirCiclo(a.dependencias).ejecutar(operador, { cicloId, motivo: 'Corregir', vista });
  return { a, pedidas, respuesta };
}

describe('lo que vuelve de la variación al reabrir', () => {
  it('con el período cerrado va al primer día abierto, se anuncia antes de la reapertura y queda en la auditoría', async () => {
    const { a, pedidas, respuesta } = await reabrirConDevolucion(true);

    expect(pedidas).toEqual(['2026-12-01']);
    expect(a.publicador.nombres().slice(-2)).toEqual([
      'cultivos.ajuste_de_division_desde_variacion',
      'cultivos.ciclo_reabierto',
    ]);
    expect(a.auditoria.entradas.at(-1)?.anterior).toMatchObject({
      variacionDevuelta: { ajustes: [{ ajusteId: 'nuevo' }] },
    });
    expect(respuesta.avisos).toMatchObject([{ codigo: 'variacion_devuelta_al_ciclo' }]);
    expect(respuesta.avisos[0]?.mensaje).toBe(
      'El costo de este ciclo subió Q 2.50: volvió de variación de producción agrícola lo que le tocaba por una división.',
    );
  });

  it('sin permiso de ver costos el aviso no dice el monto', async () => {
    const { respuesta } = await reabrirConDevolucion(false);

    expect(respuesta.avisos[0]?.mensaje).toBe(
      'Se registraron en este ciclo ajustes de una división que estaban en variación de producción agrícola.',
    );
  });
});

/** El aviso de unos ajustes devueltos al ciclo `ciclo`. */
function textoDe(ajustes: AjusteDevuelto[], verCostos = true, propios: number[] = []): string | undefined {
  const recalculos = propios.map((montoCentavos) => ({ montoCentavos }) as RecalculoDevuelto);
  return avisoDeLoDevuelto({ recalculos, ajustes }, { cicloId: 'ciclo', verCostos })[0]?.mensaje;
}

const vuelve = (montoCentavos: number, cicloNuevoId = 'ciclo'): AjusteDevuelto => ({
  ...devuelto(cicloNuevoId, '2026-12-01'),
  montoCentavos,
});

/** Lo que el ciclo le pasa al que salió de él. */
const pasa = (montoCentavos: number): AjusteDevuelto => ({
  ...vuelve(montoCentavos, 'otro'),
  ...{ tratamiento: 'a_variacion', cicloDeOrigenId: 'ciclo' },
});

describe('el texto del aviso', () => {
  it('con neto negativo dice que bajó, sin signo', () => {
    expect(textoDe([vuelve(-500)])).toBe(
      'El costo de este ciclo bajó Q 5.00: volvió de variación de producción agrícola lo que le tocaba por una división.',
    );
  });

  it('con neto cero y movimientos dice que el costo no cambió', () => {
    expect(textoDe([vuelve(250), vuelve(-250)])).toBe(
      'Se registraron ajustes de división con la variación de producción; el costo de este ciclo no cambió.',
    );
  });

  it('si también se le devolvió a otro ciclo lo agrega, solo para quien ve costos', () => {
    const ajustes = [vuelve(500), pasa(250), vuelve(250, 'otro')];

    expect(textoDe(ajustes)).toBe(
      'El costo de este ciclo subió Q 2.50: volvió de variación de producción agrícola lo que le tocaba por una división. También cambió el costo de otro ciclo que salió de este.',
    );
    expect(textoDe(ajustes, false)).toBe(
      'Se registraron en este ciclo ajustes de una división que estaban en variación de producción agrícola.',
    );
  });

  it('lo que solo compensa lo que el otro ciclo ya había recibido no lo anuncia', () => {
    expect(textoDe([vuelve(500), pasa(250)])).not.toContain('otro ciclo');
  });

  it('dice si el cambio vino de sus insumos, solo o junto con lo de una división', () => {
    const porInsumos =
      'por cambios en el costo de sus insumos (como fletes, rebajas o compras anotadas tarde) que llegaron mientras estaba cerrado';

    expect(textoDe([], true, [750])).toBe(`El costo de este ciclo subió Q 7.50 ${porInsumos}.`);
    expect(textoDe([vuelve(250)], true, [750])).toBe(
      `El costo de este ciclo subió Q 10.00 ${porInsumos}, y por lo que le tocaba de una división.`,
    );
    expect(textoDe([], true, [750, -750])).toBe(
      'Llegaron cambios de costo mientras el ciclo estaba cerrado, pero se compensan: su costo no cambió.',
    );
  });

  it('sin ver costos nombra los cambios de los insumos y los ajustes', () => {
    const agregados =
      'Se agregaron a este ciclo cambios en el costo de sus insumos que llegaron mientras estaba cerrado';

    expect(textoDe([], false, [750])).toBe(`${agregados}.`);
    expect(textoDe([vuelve(250)], false, [750])).toBe(`${agregados} y ajustes de una división.`);
  });

  it('escribe el monto con separador de miles', () => {
    expect(textoDe([], true, [848_272])).toContain('subió Q 8,482.72 ');
  });

  it('sin nada devuelto no hay aviso', () => {
    expect(textoDe([])).toBeUndefined();
  });
});
