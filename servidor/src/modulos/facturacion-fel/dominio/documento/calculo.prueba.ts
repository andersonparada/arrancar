import { describe, expect, it } from 'vitest';
import { documentoDePrueba, lineaDePrueba, ORIGEN_DE_PRUEBA } from '../../pruebas/documentos-de-prueba.js';
import { calcularDocumento } from './calculo.js';

describe('cálculo del documento', () => {
  it('caso A: 10 × Q112.00 lleva base 1,000.00 e IVA 120.00', () => {
    const { lineas, totalDeIva, granTotal, ivaDelLibroCentavos } = calcularDocumento(documentoDePrueba());

    expect(lineas[0]).toMatchObject({ cantidad: '10', precioUnitario: '112.00', precio: '1120.00', total: '1120.00' });
    expect(lineas[0]!.impuesto).toMatchObject({
      codigoDeUnidad: 1,
      montoGravable: '1000.000000',
      montoImpuesto: '120.000000',
    });
    expect([granTotal, totalDeIva, ivaDelLibroCentavos]).toEqual(['1120.00', '120.000000', 12_000]);
  });

  it('caso F: tres líneas de Q5.00 redondean el IVA una sola vez (Q1.61)', () => {
    const linea = lineaDePrueba({ cantidad: '1', precioUnitario: '5.00', totalCentavos: 500 });

    const calculado = calcularDocumento(documentoDePrueba({ lineas: [linea, linea, linea] }));

    expect(calculado.lineas[0]!.impuesto!.montoImpuesto).toBe('0.535714');
    expect(calculado.totalDeIva).toBe('1.607142');
    expect(calculado.ivaDelLibroCentavos).toBe(161);
  });

  it('caso M: 1.2345 × Q3.33 cobra 4.11 y la factura dice 4.11', () => {
    const linea = lineaDePrueba({ cantidad: '1.2345', precioUnitario: '3.33', totalCentavos: 411 });

    const [calculada] = calcularDocumento(documentoDePrueba({ lineas: [linea] })).lineas;

    expect(calculada).toMatchObject({ precio: '4.11', total: '4.11', precioUnitario: '3.3292831106' });
  });

  it('el precio es lo cobrado más el descuento', () => {
    const linea = lineaDePrueba({ descuentoCentavos: 12_000, totalCentavos: 100_000 });

    const [calculada] = calcularDocumento(documentoDePrueba({ lineas: [linea] })).lineas;

    expect(calculada).toMatchObject({ precioUnitario: '112.00', precio: '1120.00', descuento: '120.00' });
  });

  it('casos H e I: sin bloque en pequeño contribuyente; la línea exenta va con unidad 2 y sin IVA', () => {
    const exenta = lineaDePrueba({ claseFiscal: 'exenta', totalCentavos: 20_000, escenarioDeExencion: 9 });
    const gravada = lineaDePrueba({ cantidad: '1', totalCentavos: 11_200 });

    const mixta = calcularDocumento(documentoDePrueba({ lineas: [gravada, exenta] }));
    const pequeno = calcularDocumento(documentoDePrueba({ tipoDte: 'FPEQ' }));

    expect(mixta.lineas[1]!.impuesto).toMatchObject({ codigoDeUnidad: 2, montoImpuesto: '0.000000' });
    expect([mixta.granTotal, mixta.ivaDelLibroCentavos]).toEqual(['312.00', 1200]);
    expect([pequeno.totalDeIva, pequeno.ivaDelLibroCentavos, pequeno.lineas[0]!.impuesto]).toEqual([null, 0, null]);
  });

  it('una nota lleva impuestos solo si la factura que corrige los llevaba', () => {
    const nota = (tipoDte: string) =>
      calcularDocumento(documentoDePrueba({ tipoDte: 'NCRE', notaSobre: { ...ORIGEN_DE_PRUEBA, tipoDte } }));

    expect(nota('FACT').totalDeIva).toBe('120.000000');
    expect(nota('FPEQ').totalDeIva).toBeNull();
  });
});
