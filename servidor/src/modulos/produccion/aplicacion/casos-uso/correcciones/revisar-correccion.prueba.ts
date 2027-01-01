import { describe, expect, it } from 'vitest';
import { RelojFijo, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { LoteCorregible } from '../../puertos/repositorio-de-correcciones.js';
import type { DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';
import { RevisorDeCorrecciones } from './revisar-correccion.js';

const lote: LoteCorregible = {
  ...{ ordenId: 'orden', numero: 1, fecha: '2026-12-20', estado: 'terminada', bodegaDeProductoId: 'bodega' },
  ...{ documentoDeEntradaId: 'entrada', anotadoPor: 'otro', anotadoEn: '2026-12-20T12:00:00Z' },
  ...{ sinUsar: false, ajusteIds: [] },
  productos: [
    {
      ...{ productoDeOrdenId: 'p', articuloId: 'lomos', nombre: 'lomos', unidadId: 'libra', unidadNombre: 'Libra' },
      ...{ clase: 'principal', buenaOriginal: '50', buena: '50', danada: '0', precio: null, valor: null },
      ...{ costo: '1000.00', movimientoId: 'movimiento' },
    },
  ],
};

/** El mes del lote sigue abierto: la corrección lleva la fecha del lote. */
function revisorCon(hoy: string, pedidos: { entradasConCambioDeCosto?: string[] }[] = []) {
  const dependencias = {
    inventario: {
      medir: async (_operador: unknown, renglones: { cantidad: string }[]) =>
        renglones.map(({ cantidad }) => ({ cantidadBase: cantidad })),
    },
    ordenes: { obtener: async () => null },
    deCorrecciones: {
      revisarConteos: async (_operador: unknown, pedido: { entradasConCambioDeCosto?: string[] }) => {
        pedidos.push(pedido);
        return { conteosAnulados: [], articulosConAjustes: [], articulosYaFacturados: [] };
      },
    },
    fechas: { primerDiaAbierto: async () => null },
    reloj: new RelojFijo(hoy),
  };
  return new RevisorDeCorrecciones(dependencias as unknown as DependenciasDeCorrecciones);
}

const revisar = (hoy: string, pedidos?: { entradasConCambioDeCosto?: string[] }[]) =>
  revisorCon(hoy, pedidos).revisar(operadorDePrueba(), {
    ...{ lote, pedidas: [{ articuloId: 'lomos', cantidadCorrecta: '45' }] },
    ...{ boletaArchivoId: 'boleta', bloquear: false },
  });

describe('el corte semestral al revisar con el mes abierto (J12)', () => {
  it('avisa si entre el lote y hoy hay un corte, aunque la corrección lleve la fecha del lote', async () => {
    const revision = await revisar('2027-01-03');

    expect(revision.fecha).toBe('2026-12-20');
    expect(revision.avisos.map((a) => a.codigo)).toContain('corte_semestral');
  });

  it('antes del corte no avisa', async () => {
    const revision = await revisar('2026-12-30');

    expect(revision.avisos.map((a) => a.codigo)).not.toContain('corte_semestral');
  });
});

describe('las facturas al revisar (J7)', () => {
  it('con un solo producto revisa su entrada: el costo total no cambia, pero sí el de la libra', async () => {
    const pedidos: { entradasConCambioDeCosto?: string[] }[] = [];

    await revisar('2026-12-30', pedidos);

    expect(pedidos[0]!.entradasConCambioDeCosto).toEqual(['movimiento']);
  });
});
