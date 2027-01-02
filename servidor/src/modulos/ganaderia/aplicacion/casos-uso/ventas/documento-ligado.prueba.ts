import { describe, expect, it, vi } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { conDocumentosLigados } from './documento-ligado.js';

const venta = (id: string, moduloDelDocumento: VentaDto['moduloDelDocumento']) =>
  ({
    id,
    clienteId: null,
    cliente: 'Coyote',
    precioTotal: '100.00',
    moneda: 'GTQ',
    moduloDelDocumento,
    documentoDeVentaId: moduloDelDocumento ? `doc-${id}` : null,
  }) as VentaDto;

const descrito = (id: string) => ({
  documentoId: `doc-${id}`,
  numero: `A-${id}`,
  fechaEmision: '2026-03-01',
  cliente: 'Coyote',
  clienteId: null,
  totalCentavos: 10_000,
  moneda: 'GTQ',
});

function dependencias(permisosDelOperador: string[]) {
  const describir = vi.fn(async () => [descrito('1'), descrito('2'), descrito('3')]);
  const cuales = vi.fn(async () => new Set(permisosDelOperador));
  const dobles = { documentosDeVenta: { describir }, permisos: { cuales } };
  return { describir, cuales, dobles: dobles as unknown as DependenciasDeVentas };
}

describe('los documentos ligados de una lista de ventas', () => {
  const ventas = [venta('1', 'libro-de-ventas'), venta('2', 'cuentas-por-cobrar'), venta('3', 'libro-de-ventas')];

  it('se piden juntos y los permisos se leen una sola vez, con montos según el módulo de cada uno', async () => {
    const { describir, cuales, dobles } = dependencias(['libro-de-ventas.documentos.ver']);

    const salida = await conDocumentosLigados(dobles, operadorDePrueba(), [...ventas, venta('4', null)]);

    expect(describir).toHaveBeenCalledOnce();
    expect(describir).toHaveBeenCalledWith(expect.anything(), {
      'libro-de-ventas': ['doc-1', 'doc-3'],
      'cuentas-por-cobrar': ['doc-2'],
    });
    expect(cuales).toHaveBeenCalledOnce();
    expect(salida.map((v) => v.documentoLigado?.total)).toEqual(['100.00', null, '100.00', undefined]);
  });

  it('sin ningún documento ligado no pregunta nada', async () => {
    const { describir, cuales, dobles } = dependencias([]);

    await conDocumentosLigados(dobles, operadorDePrueba(), [venta('4', null)]);

    expect(describir).not.toHaveBeenCalled();
    expect(cuales).not.toHaveBeenCalled();
  });
});
