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

function dobles(estado = 'terminada') {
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
  const publicadorDeEventos = new PublicadorEventosEnMemoria();
  const dependencias = {
    ...{ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), reloj: new RelojFijo('2026-03-28') },
    ...{ auditoria, publicadorDeEventos, inventario },
    repositorio: {
      bloquear: async () => ({ orden, consumos: [{ articuloId: 'fresa' }], ajusteIds: ['a'] }),
      anular: async () => void llamadas.push('anular'),
    },
    consultas: {
      obtener: async () => ({ articuloId: 'mermelada', consumos: [], costos: {} }),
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
      ...['mes', 'candados', 'perdida'],
      ...['entrada_de_produccion', 'salida_a_produccion', 'anular'],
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

    await expect(anular(doble.dependencias)).rejects.toMatchObject({ codigo: 'producto_ya_usado' });
  });

  it('no anula dos veces', async () => {
    await expect(anular(dobles('anulada').dependencias)).rejects.toMatchObject({ codigo: 'lote_ya_anulado' });
  });

  it('avisa al cerrar el mes de las pérdidas rechazadas', async () => {
    const respuesta = await new RevisarCierreDeProduccion(dobles().dependencias).ejecutar(operador, '2026-03-01');

    expect(respuesta).toMatchObject({ hallazgos: [{ nivel: 'aviso', codigo: 'perdida_rechazada_de_lote' }] });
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
