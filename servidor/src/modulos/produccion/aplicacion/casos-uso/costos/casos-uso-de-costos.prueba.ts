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
  ...{ ordenId, numero: 1, fecha: '2026-03-10', documentoDeEntradaId: 'e' },
  productos: [{ articuloId: 'a', movimientoDeEntradaId: 'm', clase: 'principal', valorDeReparto: 0, costo: 1_000 }],
  diferencias: montos.map((montoCentavos, i) => ({ id: `d${i}`, fecha: '2026-03-02', montoCentavos })),
});

interface Escenario {
  /** Lo pendiente de cada lote, ronda a ronda. */
  rondas?: LotePorActualizar[][];
  registradas?: DiferenciaRegistrada[];
  abre?: string | null;
  /** El primer día abierto de cada fecha, cuando no todas van al mismo. */
  abreDe?: (fecha: string) => string | null;
}

function dobles({ rondas = [], registradas = [], abre = null, abreDe = () => abre }: Escenario = {}) {
  const pedidos: unknown[] = [];
  const ajustes: Array<{ fecha: string; montoCentavos: number }> = [];
  let ronda = 0;
  let actual: LotePorActualizar[] = [];
  const costos = {
    registrar: async (pedido: unknown) => (pedidos.push(pedido), registradas),
    sinPonerAlDia: async () => {
      actual = rondas[ronda++] ?? [];
      return actual.flatMap(({ ordenId, fecha: fechaDelLote, diferencias }) =>
        diferencias.map((una) => ({ ...una, ordenId, fechaDelLote, anio: 2026, numero: 1, recetaNombre: 'x' })),
      );
    },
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
    fechas: { primerDiaAbierto: async (_o: unknown, fecha: string) => abreDe(fecha) },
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

describe('lo pendiente de dos años', () => {
  const deDosAnios = (enero: number): LotePorActualizar => ({
    ...lote('mermelada', []),
    fecha: '2026-12-28',
    diferencias: [
      { id: 'dic', fecha: '2026-12-28', montoCentavos: 4_000 },
      { id: 'ene', fecha: '2027-01-10', montoCentavos: enero },
    ],
  });
  const ponerAlDia = async (doble: ReturnType<typeof dobles>) =>
    new PonerAlDiaLosCostos(doble.dependencias).ejecutar(operador, todas);

  it('+40.00 de diciembre y +8.00 de enero son dos ajustes, cada uno en su mes', async () => {
    const doble = dobles({ rondas: [[deDosAnios(800)]] });

    expect(await ponerAlDia(doble)).toEqual({ actualizaciones: 2, lotesPendientes: 0 });
    expect(doble.ajustes).toEqual([
      { fecha: '2026-12-28', montoCentavos: 4_000 },
      { fecha: '2027-01-10', montoCentavos: 800 },
    ]);
  });

  it('+40.00 y -40.00 de meses distintos no se anulan: se ponen al día los dos', async () => {
    const doble = dobles({ rondas: [[deDosAnios(-4_000)]] });

    expect(await ponerAlDia(doble)).toEqual({ actualizaciones: 2, lotesPendientes: 0 });
    expect(doble.ajustes.map(({ montoCentavos }) => montoCentavos)).toEqual([4_000, -4_000]);
  });

  it('con diciembre ya cerrado los dos caen en enero y, si se anulan, no falta nada', async () => {
    const abreDe = (fecha: string) => (fecha < '2027' ? '2027-01-01' : null);
    const doble = dobles({ rondas: [[deDosAnios(-4_000)]], abreDe });

    expect(await ponerAlDia(doble)).toEqual({ actualizaciones: 0, lotesPendientes: 0 });
  });

  it('un mismo cambio con costo de diciembre y de enero anuncia un evento por mes', async () => {
    const enEnero = { ...registrada('o1'), diferenciaId: 'y', fecha: '2027-01-10' };
    const doble = dobles({ registradas: [{ ...registrada('o1'), fecha: '2026-12-28' }, enEnero] });

    await new RegistrarDiferenciasDeCosto(doble.dependencias).ejecutar(operador, {
      ...{ movimientos: ['m'], documentos: [], eventoId: 'ev' },
    });

    expect(doble.publicadorDeEventos.publicados).toMatchObject([
      { datos: { ordenId: 'o1', fecha: '2026-12-28', renglones: [{ diferenciaId: 'x' }] } },
      { datos: { ordenId: 'o1', fecha: '2027-01-10', renglones: [{ diferenciaId: 'y' }] } },
    ]);
  });
});
