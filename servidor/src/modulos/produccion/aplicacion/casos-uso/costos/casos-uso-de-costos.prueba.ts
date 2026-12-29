import { describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DiferenciaRegistrada, LotePorActualizar } from '../../puertos/repositorio-de-costos.js';
import { AtenderCambiosDeCosto } from './atender-cambios-de-costo.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';
import { PonerAlDiaLosCostos } from './poner-al-dia.js';
import { RegistrarDiferenciasDeCosto } from './registrar-diferencias.js';

const operador = operadorDePrueba();
const todas = { veTodasLasBodegas: true };

const lote = (ordenId: string, montos: number[]): LotePorActualizar => ({
  ...{ ordenId, numero: 1, fecha: '2026-03-10', documentoDeEntradaId: 'e', movimientoDeEntradaId: 'm' },
  diferencias: montos.map((montoCentavos, i) => ({ id: `d${i}`, fecha: '2026-03-02', montoCentavos })),
});

interface Escenario {
  /** Lo pendiente de cada lote, ronda a ronda. */
  rondas?: LotePorActualizar[][];
  registradas?: DiferenciaRegistrada[];
  abre?: string | null;
}

function dobles({ rondas = [], registradas = [], abre = null }: Escenario = {}) {
  const pedidos: unknown[] = [];
  const ajustes: Array<{ fecha: string; montoCentavos: number }> = [];
  let ronda = 0;
  let actual: LotePorActualizar[] = [];
  const costos = {
    registrar: async (pedido: unknown) => (pedidos.push(pedido), registradas),
    pendientes: async () => (actual = rondas[ronda++] ?? []),
    bloquear: async (ordenId: string) => actual.find((l) => l.ordenId === ordenId) ?? null,
    agregar: async () => {},
  };
  const inventario = {
    ajustarCosto: async (_o: unknown, datos: { fecha: string; montoCentavos: number }) => {
      ajustes.push({ fecha: datos.fecha, montoCentavos: datos.montoCentavos });
      return { documentoId: 'aj', repartos: [{ absorbidoCentavos: 100 }] };
    },
  };
  const auditoria = new AuditoriaEnMemoria();
  const publicadorDeEventos = new PublicadorEventosEnMemoria();
  const dependencias = {
    ...{ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), auditoria, publicadorDeEventos, costos, inventario },
    fechas: { primerDiaAbierto: async () => abre },
  } as unknown as DependenciasDeCostos;
  return { dependencias, pedidos, ajustes, auditoria, publicadorDeEventos };
}

const registrada = (ordenId: string): DiferenciaRegistrada => ({
  ...{ diferenciaId: 'x', ordenId, movimientoId: 'm', articuloId: 'a', tipoDeInventario: 'materia_prima' },
  ...{ documentoDeCostoId: null, fecha: '2026-03-02', diferenciaCentavos: 3750, contrapartida: 'inventario' },
});

describe('atender un cambio de costo', () => {
  const evento = (nombre: string, datos: object) => ({ id: 'ev', nombre, datos }) as never;

  it('revisa las salidas de lotes y los repartos, y publica un evento por lote en el primer día abierto', async () => {
    const doble = dobles({ registradas: [registrada('o1'), registrada('o2')], abre: '2026-04-01' });
    const datos = {
      diferencias: [
        { movimientoId: 'mio', moduloDeOrigen: 'produccion' },
        { movimientoId: 'ajeno', moduloDeOrigen: 'cultivos' },
      ],
      repartos: [{ documentoId: 'flete' }, { documentoId: 'flete' }],
    };

    await new AtenderCambiosDeCosto(new RegistrarDiferenciasDeCosto(doble.dependencias)).ejecutar(operador, [
      evento('inventarios.costo_recalculado', datos),
    ]);

    expect(doble.pedidos).toEqual([{ movimientos: ['mio'], documentos: ['flete'], eventoId: 'ev' }]);
    expect(doble.publicadorDeEventos.publicados).toMatchObject([
      { nombre: 'produccion.insumos_recalculados', datos: { ordenId: 'o1', fecha: '2026-04-01' } },
      { nombre: 'produccion.insumos_recalculados', datos: { ordenId: 'o2' } },
    ]);
  });

  it('no consulta nada por un evento que no toca lotes', async () => {
    const doble = dobles();

    await new AtenderCambiosDeCosto(new RegistrarDiferenciasDeCosto(doble.dependencias)).ejecutar(operador, [
      evento('inventarios.documento_anulado', { documentoId: 'd', clase: 'salida_por_venta' }),
      evento('inventarios.costo_recalculado', { diferencias: [], repartos: [] }),
    ]);

    expect(doble.pedidos).toEqual([]);
  });
});

describe('poner al día todo', () => {
  it('exige ver todas las bodegas', () => {
    const caso = new PonerAlDiaLosCostos(dobles().dependencias);

    expect(() => caso.ejecutar(operador, { veTodasLasBodegas: false })).toThrow('todas las bodegas');
  });

  it('sigue la cadena: lo que deja pendiente una puesta al día entra en la ronda siguiente', async () => {
    const doble = dobles({ rondas: [[lote('salsa', [500, -100])], [lote('platillo', [200])]] });

    const resultado = await new PonerAlDiaLosCostos(doble.dependencias).ejecutar(operador, todas);

    expect(resultado).toEqual({ actualizaciones: 2, lotesPendientes: 0 });
    expect(doble.ajustes).toEqual([
      { fecha: '2026-03-10', montoCentavos: 400 },
      { fecha: '2026-03-10', montoCentavos: 200 },
    ]);
    expect(doble.publicadorDeEventos.publicados.map((e) => e.nombre)).toEqual([
      'produccion.costos_actualizados',
      'produccion.costos_actualizados',
    ]);
    expect(doble.auditoria.acciones()).toEqual(['produccion.costos:crear', 'produccion.costos:crear']);
  });

  it('si la cadena no termina en veinte rondas, dice lo que quedó pendiente', async () => {
    const rondas = Array.from({ length: 30 }, () => [lote('o', [100])]);
    const doble = dobles({ rondas });

    const resultado = await new PonerAlDiaLosCostos(doble.dependencias).ejecutar(operador, todas);

    expect(resultado).toEqual({ actualizaciones: 20, lotesPendientes: 1 });
  });
});
