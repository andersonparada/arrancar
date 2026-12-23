import { describe, expect, it } from 'vitest';
import { resumirSinAclarar, type DocumentoPorRevisar } from './sin-aclarar.js';

const documento = (cambios: Partial<DocumentoPorRevisar> = {}): DocumentoPorRevisar => ({
  tipo: 'factura',
  estado: 'vigente',
  conCliente: true,
  conDestino: false,
  totalCentavos: 112000,
  liquidadoCentavos: 0,
  contadoCentavos: 0,
  anotadoAlAnularCentavos: 0,
  retencionesCentavos: 0,
  porCobrarCentavos: 0,
  ...cambios,
});

const resumir = (documentos: DocumentoPorRevisar[], aLaCartera = false) =>
  resumirSinAclarar(documentos, { consumidorFinalALaCartera: aLaCartera });

describe('lo que no dice cómo se cobró', () => {
  it('cuenta facturas y, aparte, notas de crédito; la cambiaria cuenta aunque no tenga cliente', () => {
    const resumen = resumir([
      documento(),
      documento({ tipo: 'factura_cambiaria', conCliente: false }),
      documento({ tipo: 'nota_de_credito', totalCentavos: 100 }),
    ]);

    expect(resumen.facturas).toEqual({ cantidad: 2, montoCentavos: 224000 });
    expect(resumen.notasDeCredito).toEqual({ cantidad: 1, montoCentavos: 100 });
  });

  it('las notas de débito y de abono van cada una en su grupo, sin sumarse con nada', () => {
    const resumen = resumir([
      documento({ tipo: 'nota_de_debito', totalCentavos: 500 }),
      documento({ tipo: 'nota_de_abono', totalCentavos: 300 }),
    ]);

    expect(resumen.notasDeDebito).toEqual({ cantidad: 1, montoCentavos: 500 });
    expect(resumen.notasDeAbono).toEqual({ cantidad: 1, montoCentavos: 300 });
    expect(resumen.facturas.cantidad + resumen.notasDeCredito.cantidad).toBe(0);
  });

  it('sin cliente, la nota de débito es venta y las que rebajan van aparte; con la otra opción, cada una en su grupo', () => {
    const sinCliente = (['nota_de_debito', 'nota_de_credito', 'nota_de_abono'] as const).map((tipo) =>
      documento({ tipo, conCliente: false, totalCentavos: 100 }),
    );

    const fuera = resumir(sinCliente);
    const dentro = resumir(sinCliente, true);

    expect(fuera.consumidorFinal).toEqual({ cantidad: 1, montoCentavos: 100 });
    expect(fuera.notasAConsumidorFinal).toEqual({ cantidad: 2, montoCentavos: 200 });
    expect([dentro.notasDeDebito, dentro.notasDeCredito, dentro.notasDeAbono].map((g) => g.cantidad)).toEqual([
      1, 1, 1,
    ]);
    expect(dentro.consumidorFinal.cantidad + dentro.notasAConsumidorFinal.cantidad).toBe(0);
  });

  it('el consumidor final va aparte, salvo que la empresa lo mande a la cartera', () => {
    const venta = documento({ conCliente: false });

    expect(resumir([venta]).consumidorFinal.cantidad).toBe(1);
    expect(resumir([venta]).facturas.cantidad).toBe(0);
    expect(resumir([venta], true).facturas.cantidad).toBe(1);
  });

  it('no cuenta recibos, factura especial, lo que ya tiene destino ni lo que dice cómo se cobró', () => {
    const resumen = resumir([
      documento({ tipo: 'recibo' }),
      documento({ tipo: 'factura_especial_recibida' }),
      documento({ conDestino: true }),
      documento({ liquidadoCentavos: 112000, contadoCentavos: 112000 }),
    ]);

    expect(Object.values(resumen).every(({ cantidad }) => cantidad === 0)).toBe(true);
  });

  it('cuenta por la diferencia el contado cuya retención esperada se anuló o bajó', () => {
    const contado = { liquidadoCentavos: 110200, contadoCentavos: 110200, totalCentavos: 112000 };

    expect(resumir([documento({ ...contado, retencionesCentavos: 1800 })]).contadoConRetencion.cantidad).toBe(0);
    expect(resumir([documento(contado)]).contadoConRetencion).toEqual({ cantidad: 1, montoCentavos: 1800 });
  });

  it('cuenta el contado anulado sin decir si el dinero se devolvió', () => {
    const anulado = documento({ estado: 'anulado', liquidadoCentavos: 112000, contadoCentavos: 112000 });

    expect(resumir([anulado]).contadoAnulados).toEqual({ cantidad: 1, montoCentavos: 112000 });
    expect(resumir([{ ...anulado, anotadoAlAnularCentavos: 112000 }]).contadoAnulados.cantidad).toBe(0);
  });
});
