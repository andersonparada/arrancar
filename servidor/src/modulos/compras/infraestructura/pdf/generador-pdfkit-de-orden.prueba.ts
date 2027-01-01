import { describe, expect, it } from 'vitest';
import { paginasDelPdf } from '../../../core/impresion/pdf/texto-del-pdf.soporte.js';
import type { LineaDeOrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { PapelDeOrden } from '../../aplicacion/dto/papel.dto.js';
import { GeneradorPdfkitDeOrden } from './generador-pdfkit-de-orden.js';

const linea = (descripcion: string, precioUnitario: string | null, total: string) =>
  ({ descripcion, cantidad: '40', unidadNombre: 'Quintal', precioUnitario, total }) as LineaDeOrdenDto;

const UREA = linea('Urea', '280.000000', '11200.00');
const CAL = linea('Cal', null, '12000.00');

async function escrito(totalConIva: string, lineas: LineaDeOrdenDto[]): Promise<string> {
  const orden = { numero: 1, anioDeNumero: 2027, estado: 'vigente', version: 1, fecha: '2027-03-01', moneda: 'GTQ' };
  const papel = {
    empresa: { nombre: 'Finca', nit: null, correo: null },
    orden: { ...orden, proveedorNombre: 'Agro Sur', proveedorNit: null, totalConIva, lineas },
  } as unknown as PapelDeOrden;
  return paginasDelPdf(await new GeneradorPdfkitDeOrden().generar(papel))
    .flat()
    .join('\n');
}

describe('el PDF de una orden', () => {
  it('con precio pactado en todo lleva precios y total', async () => {
    const texto = await escrito('11200.00', [UREA]);

    expect(texto).toContain('Q280.00');
    expect(texto).toContain('Total (IVA incluido): Q11,200.00');
    expect(texto).not.toContain('Por confirmar');
  });

  it('no presenta como precio lo que el comprador calculó', async () => {
    const texto = await escrito('12000.00', [CAL]);

    expect(texto).toContain('Por confirmar');
    expect(texto).not.toContain('12,000');
    expect(texto).not.toContain('Total (IVA incluido)');
  });

  it('con líneas mezcladas pone lo pactado y ningún total de la orden', async () => {
    const texto = await escrito('23200.00', [UREA, CAL]);

    expect(texto).toContain('Q11,200.00');
    expect(texto).toContain('Por confirmar');
    expect(texto).not.toContain('12,000');
    expect(texto).not.toContain('Total (IVA incluido)');
  });
});
