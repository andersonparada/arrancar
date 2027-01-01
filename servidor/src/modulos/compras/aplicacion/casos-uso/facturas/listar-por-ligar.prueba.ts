import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoDeCompra } from '../../puertos/facturas.js';
import type { DependenciasDeFacturas } from './dependencias.js';
import { ListarFacturasPorLigar } from './listar-por-ligar.js';

const documento = (n: number): DocumentoDeCompra => ({
  ...{ id: `d${n}`, tipo: 'factura', numero: `A-${n}`, fecha: '2027-03-10', vigente: true },
  ...{ proveedorId: 'p', moneda: 'GTQ', documentoAfectadoId: null, respaldaRecibos: false },
  lineas: [{ lineaId: `l${n}`, numero: 1, descripcion: 'Urea', total: 10_000n, costo: 8_929n, totalEnMoneda: null }],
});

/** 150 documentos del proveedor, en páginas de 100; los `ligados` primeros ya están ligados enteros. */
function listar(ligados: number) {
  const todos = Array.from({ length: 150 }, (_, n) => documento(n));
  const yaLigadas = new Set(todos.slice(0, ligados).map((d) => d.lineas[0]!.lineaId));
  const facturas = {
    delProveedor: async (_: string, saltar: number) => todos.slice(saltar, saltar + 100),
    ligado: async (ids: string[]) =>
      new Map(
        ids.filter((id) => yaLigadas.has(id)).map((id) => [id, { total: 10_000n, costo: 0n, totalEnMoneda: 0n }]),
      ),
    directoPorLigar: async () => [],
  };
  const dependencias = {
    facturas,
    unidadDeTrabajo: { ejecutar: (_: unknown, trabajo: () => unknown) => trabajo() },
    consultas: { obtener: async () => ({ proveedorId: 'p' }) },
  } as unknown as DependenciasDeFacturas;
  return new ListarFacturasPorLigar(dependencias).ejecutar({} as Operador, 'o');
}

describe('las facturas por ligar del proveedor', () => {
  it('una factura vieja sin ligar aparece aunque las 100 más nuevas ya estén ligadas', async () => {
    const porLigar = await listar(120);

    expect(porLigar).toHaveLength(30);
    expect(porLigar[0]!.documentoId).toBe('d120');
  });

  it('entrega a lo más 100, las más nuevas', async () => {
    const porLigar = await listar(10);

    expect(porLigar).toHaveLength(100);
    expect([porLigar[0]!.documentoId, porLigar.at(-1)!.documentoId]).toEqual(['d10', 'd109']);
  });
});
