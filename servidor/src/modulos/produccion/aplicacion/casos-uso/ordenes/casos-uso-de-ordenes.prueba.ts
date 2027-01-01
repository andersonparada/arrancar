import { describe, expect, it, vi } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { AnularOrden } from './anular-orden.js';
import { calcularGastos } from './calcular-gastos.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { RevisarCierreDeProduccion } from './revisar-cierre.js';

const operador = operadorDePrueba();
const permisos = { puedeAprobar: false, puedeAnular: true };

function dobles({
  estado = 'terminada',
  puestasAlDia = [] as string[],
  lotesPendientes = 0,
  contabilidad = false,
} = {}) {
  const llamadas: string[] = [];
  const anotar = (nombre: string) => vi.fn(async () => (llamadas.push(nombre), { avisos: [] }));
  const inventario = {
    exigirMesAbierto: anotar('mes'),
    tomarCandados: anotar('candados'),
    anularPerdida: anotar('perdida'),
    anularDocumento: vi.fn(async (_o: unknown, { clase }: { clase: string }) => void llamadas.push(clase)),
  };
  const orden = {
    id: 'o',
    numero: 4,
    estado,
    fecha: '2026-03-01',
    documentoDeSalidaId: 's',
    documentoDeEntradaId: 'e',
  };
  const auditoria = new AuditoriaEnMemoria();
  const costos = {
    vigentesDe: async () => puestasAlDia,
    sinPonerAlDia: async () =>
      Array.from({ length: lotesPendientes }, (_, i) => ({
        ...{ ordenId: `o${i}`, anio: 2026, numero: i, recetaNombre: 'x' },
        ...{ fechaDelLote: '2026-03-01', fecha: '2026-03-02', montoCentavos: 100 },
      })),
    hayLotesEn: async () => true,
  };
  const deshacedor = {
    deshacer: async (_o: unknown, { actualizacionId }: { actualizacionId: string }) =>
      void llamadas.push(`deshacer ${actualizacionId}`),
  };
  const publicadorDeEventos = new PublicadorEventosEnMemoria();
  const dependencias = {
    ...{ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), reloj: new RelojFijo('2026-03-28') },
    ...{ auditoria, publicadorDeEventos, inventario, costos, deshacedor },
    correcciones: {
      lote: async () => null,
      listar: async () => [],
      cambiosVigentesDelLote: async () => puestasAlDia.map((id) => ({ tipo: 'puesta', id })),
    },
    deshacedorDeCorrecciones: { retirarPendiente: async () => undefined },
    fechas: { primerDiaAbierto: async () => null },
    pregunta: { llevaContabilidad: async () => contabilidad },
    politica: { paraEmpresa: async () => ({ incluirManoDeObra: false }) },
    repositorio: {
      bloquear: async () => ({ orden, productos: [], consumos: [{ articuloId: 'fresa' }], ajusteIds: ['a'] }),
      anular: async () => void llamadas.push('anular'),
    },
    consultas: {
      obtener: async () => ({ articuloId: 'mermelada', consumos: [], productos: [], costos: {} }),
      conPerdidaRechazada: async () => [{ numero: 4, anio: 2026 }],
    },
  } as unknown as DependenciasDeOrdenes;
  return { dependencias, inventario, llamadas, auditoria, publicadorDeEventos };
}

const anular = (dependencias: DependenciasDeOrdenes) =>
  new AnularOrden(dependencias).ejecutar(operador, {
    ...{ ordenId: 'o', motivo: 'Mal', permisos },
    vista: { verCostos: false },
  });

describe('anular un lote', () => {
  it('deshace las pérdidas, la entrada y la salida, en ese orden, y deja rastro', async () => {
    const doble = dobles();

    const { orden } = await anular(doble.dependencias);

    expect(doble.llamadas).toEqual([
      ...['mes', 'candados', 'anular', 'perdida'],
      ...['entrada_de_produccion', 'salida_a_produccion'],
    ]);
    expect(orden).not.toHaveProperty('costos');
    expect(doble.auditoria.acciones()).toEqual(['produccion.ordenes:anular']);
    expect(doble.publicadorDeEventos.publicados.map((e) => e.nombre)).toEqual(['produccion.orden_anulada']);
  });

  it('dice que el producto ya se usó cuando no alcanza para devolver la entrada', async () => {
    const doble = dobles();
    doble.inventario.anularDocumento.mockRejectedValue(
      Object.assign(new Error('La existencia quedaría negativa.'), { codigo: 'existencia_negativa' }),
    );

    await expect(anular(doble.dependencias)).rejects.toMatchObject({
      codigo: 'producto_ya_usado',
      message: expect.not.stringMatching(/ajuste|registre un faltante/i),
    });
  });

  it('no anula dos veces', async () => {
    await expect(anular(dobles({ estado: 'anulada' }).dependencias)).rejects.toMatchObject({
      codigo: 'lote_ya_anulado',
    });
  });

  it('avisa al cerrar el mes de las pérdidas rechazadas', async () => {
    const respuesta = await new RevisarCierreDeProduccion(dobles().dependencias).ejecutar(operador, '2026-03-01');

    expect(respuesta).toMatchObject({ hallazgos: [{ nivel: 'aviso', codigo: 'perdida_rechazada_de_lote' }] });
  });

  it('antes de mover nada deshace las puestas al día, de la última a la primera', async () => {
    const doble = dobles({ puestasAlDia: ['dos', 'una'] });

    await anular(doble.dependencias);

    expect(doble.llamadas.slice(0, 5)).toEqual(['mes', 'candados', 'deshacer dos', 'deshacer una', 'anular']);
  });
});

describe('el cierre del mes', () => {
  const codigos = async (periodo: string, opciones: Parameters<typeof dobles>[0]) =>
    (await new RevisarCierreDeProduccion(dobles(opciones).dependencias).ejecutar(operador, periodo))!.hallazgos.map(
      ({ codigo, nivel }) => `${codigo}:${nivel}`,
    );

  it('los costos por poner al día avisan de enero a noviembre y en diciembre no dejan cerrar', async () => {
    expect(await codigos('2026-11-01', { lotesPendientes: 3 })).toContain('costos_de_lotes_por_poner_al_dia:aviso');
    expect(await codigos('2026-12-01', { lotesPendientes: 3 })).toContain('costos_de_lotes_por_poner_al_dia:bloquea');
  });

  it('el de los costos lleva a la pantalla donde se ponen al día', async () => {
    const caso = new RevisarCierreDeProduccion(dobles({ lotesPendientes: 1 }).dependencias);
    const respuesta = await caso.ejecutar(operador, '2026-12-01');

    expect(respuesta!.hallazgos).toContainEqual(
      expect.objectContaining({ enlace: { texto: 'Ver los costos por poner al día', ruta: '/produccion/costos' } }),
    );
  });

  it('en diciembre, con Contabilidad y sin sueldos en el costo, avisa; en otro mes o sin ella, no', async () => {
    expect(await codigos('2026-12-01', { contabilidad: true })).toContain('lotes_sin_sueldos_ni_gas:aviso');
    expect(await codigos('2026-12-01', {})).not.toContain('lotes_sin_sueldos_ni_gas:aviso');
    expect(await codigos('2026-11-01', { contabilidad: true })).not.toContain('lotes_sin_sueldos_ni_gas:aviso');
  });
});

describe('sueldos y gas del lote', () => {
  const pedido = {
    solicitud: { cantidadPreparada: '50', manoDeObra: null, gastosIndirectos: null },
    version: { rendimiento: '100', manoDeObra: '150.00', gastosIndirectos: '60.00' },
    politica: { incluirManoDeObra: true },
    vista: { verCostos: false },
    seSalvoAlgo: true,
  } as unknown as Parameters<typeof calcularGastos>[0];

  it('propone los de la receta según lo preparado, y nada si no se suman al costo', () => {
    expect(calcularGastos(pedido)).toMatchObject({ manoDeObra: 7500n, gastosIndirectos: 3000n, avisos: [] });

    const sinSumar = { ...pedido, politica: { ...pedido.politica, incluirManoDeObra: false } };
    expect(calcularGastos(sinSumar)).toMatchObject({ manoDeObra: 0n, gastosIndirectos: 0n });
  });

  it('avisa si se escribe más de lo propuesto, y solo lo escribe quien ve costos', () => {
    const solicitud = { ...pedido.solicitud, manoDeObra: '100.00' };

    expect(() => calcularGastos({ ...pedido, solicitud })).toThrow('No puede escribir');
    expect(calcularGastos({ ...pedido, solicitud, vista: { verCostos: true } }).avisos).toHaveLength(1);
  });
});
