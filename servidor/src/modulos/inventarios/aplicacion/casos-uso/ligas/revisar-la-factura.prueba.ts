import { describe, expect, it } from 'vitest';
import {
  DocumentoQueNoSeLiga,
  FacturaDeUnRecibo,
  LineaQueNoSeLiga,
  ProveedorDistinto,
} from '../../../dominio/errores-de-ligas.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { DocumentoPorLigar } from '../../puertos/ligas-por-facturar.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import { exigirLigable, exigirLineaLigable, exigirMismoProveedor } from './revisar-la-factura.js';

const factura: DocumentoPorLigar = {
  ...{ id: 'f', tipo: 'factura', vigente: true, proveedorId: 'p', moneda: 'GTQ' },
  ...{ fechaContable: '2026-12-01', etiqueta: 'A-1', reciboQueRespalda: null },
};

const linea = (cambios: Partial<LineaDeCompra>) =>
  ({
    ...{ documentoId: 'f', documentoVigente: true, descartada: false, esInventario: true, enPuente: true },
    ...cambios,
  }) as LineaDeCompra;

describe('lo que se puede ligar (MLL-B3)', () => {
  it('admite factura, recibo y factura especial vigentes en quetzales', () => {
    for (const tipo of ['factura', 'recibo', 'factura_especial'])
      expect(exigirLigable({ ...factura, tipo }).tipo).toBe(tipo);
  });

  it('nunca la factura de un recibo, una nota, un anulado ni otra moneda (caso 18)', () => {
    expect(() => exigirLigable({ ...factura, reciboQueRespalda: 'r' })).toThrow(FacturaDeUnRecibo);
    for (const cambio of [{ tipo: 'nota_de_credito' }, { vigente: false }, { moneda: 'USD' }])
      expect(() => exigirLigable({ ...factura, ...cambio })).toThrow(DocumentoQueNoSeLiga);
  });

  it('la línea es de inventario, está en el puente y no se descartó', () => {
    expect(() => exigirLineaLigable(linea({}), 'f')).not.toThrow();
    for (const cambio of [{ esInventario: false }, { enPuente: false }, { descartada: true }])
      expect(() => exigirLineaLigable(linea(cambio), 'f')).toThrow(LineaQueNoSeLiga);
  });

  it('no liga si anularon la factura mientras se esperaba el candado de la línea', () => {
    expect(() => exigirLineaLigable(linea({ documentoVigente: false }), 'f')).toThrow(DocumentoQueNoSeLiga);
  });

  it('las entradas son del proveedor de la factura', () => {
    const deOtro = { proveedorId: 'otro' } as DocumentoGuardado;

    expect(() => exigirMismoProveedor(factura, [deOtro])).toThrow(ProveedorDistinto);
  });
});
