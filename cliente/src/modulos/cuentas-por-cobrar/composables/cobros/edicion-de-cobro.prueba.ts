import { describe, expect, it } from 'vitest';
import {
  aplicarAlMasViejo,
  edicionInicialDeCobro,
  resumenDelCobro,
  retencionNuevaVacia,
  solicitudDeCobro,
  type EdicionDeCobro,
} from './edicion-de-cobro';

const edicion = (cambios: Partial<EdicionDeCobro> = {}): EdicionDeCobro => ({
  ...edicionInicialDeCobro('cliente-1'),
  ...cambios,
});

describe('resumenDelCobro', () => {
  it('con el monto vacío, lo recibido es lo aplicado', () => {
    const resumen = resumenDelCobro(edicion({ aplicado: { a: '100.00', b: '50.50' } }));
    expect(resumen).toMatchObject({ recibidoCentavos: 15050, aplicadoCentavos: 15050, aFavorCentavos: 0 });
    expect(resumen.esAnticipo).toBe(false);
  });

  it('lo que sobra del monto escrito queda a favor', () => {
    const resumen = resumenDelCobro(edicion({ monto: '200', aplicado: { a: '150.00' } }));
    expect(resumen.aFavorCentavos).toBe(5000);
  });

  it('dinero sin ninguna factura es un anticipo', () => {
    expect(resumenDelCobro(edicion({ monto: '500' })).esAnticipo).toBe(true);
  });

  it('aplicar más de lo recibido se avisa', () => {
    expect(resumenDelCobro(edicion({ monto: '10', aplicado: { a: '20' } })).aplicaDeMas).toBe(true);
  });

  it('solo retenciones no recibe dinero ni deja saldo a favor', () => {
    const resumen = resumenDelCobro(
      edicion({
        forma: 'solo_retenciones',
        aplicado: { a: '15' },
        retencionesNuevas: [{ ...retencionNuevaVacia('a'), monto: '15.00' }],
      }),
    );
    expect(resumen).toMatchObject({ recibidoCentavos: 0, retenidoCentavos: 1500, esAnticipo: false });
  });

  it('ignora los cargos sin monto o con un importe que no se entiende', () => {
    const resumen = resumenDelCobro(edicion({ aplicado: { a: '', b: 'abc', c: '10' } }));
    expect(resumen.aplicadoCentavos).toBe(1000);
  });
});

describe('aplicarAlMasViejo', () => {
  const cargos = [
    { id: 'nuevo', fechaEmision: '2026-03-01', saldo: '300.00' },
    { id: 'viejo', fechaEmision: '2026-01-01', saldo: '100.00' },
    { id: 'medio', fechaEmision: '2026-02-01', saldo: '200.00' },
  ];

  it('salda primero lo más viejo y deja lo que no alcanza parcial', () => {
    expect(aplicarAlMasViejo(cargos, 25050)).toEqual({ viejo: '100.00', medio: '150.50' });
  });

  it('no pasa del saldo de cada cargo', () => {
    expect(aplicarAlMasViejo(cargos, 100000)).toEqual({ viejo: '100.00', medio: '200.00', nuevo: '300.00' });
  });

  it('sin dinero no reparte nada', () => {
    expect(aplicarAlMasViejo(cargos, 0)).toEqual({});
  });
});

describe('solicitudDeCobro', () => {
  it('un depósito lleva cuenta, medio y el monto aplicado, sin anticipo', () => {
    const solicitud = solicitudDeCobro(
      edicion({ medio: 'transferencia', cuentaBancariaId: 'cuenta-1', referencia: ' 998 ', aplicado: { a: '100.00' } }),
    );
    expect(solicitud).toEqual({
      clienteId: 'cliente-1',
      forma: 'deposito',
      medio: 'transferencia',
      monto: '100.00',
      cuentaBancariaId: 'cuenta-1',
      referencia: '998',
      aplicaciones: [{ cargoId: 'a', monto: '100.00' }],
      retenciones: [],
      retencionesNuevas: [],
    });
  });

  it('solo retenciones no manda dinero, medio ni cuenta', () => {
    const solicitud = solicitudDeCobro(
      edicion({ forma: 'solo_retenciones', medio: 'cheque', cuentaBancariaId: 'x', aplicado: { a: '15' } }),
    );
    expect(solicitud).not.toHaveProperty('monto');
    expect(solicitud).not.toHaveProperty('medio');
    expect(solicitud).not.toHaveProperty('cuentaBancariaId');
  });

  it('el banco solo viaja con un cheque', () => {
    const base = { medio: 'cheque' as const, bancoDelCheque: 'Banrural', aplicado: { a: '1' } };
    expect(solicitudDeCobro(edicion(base)).bancoDelCheque).toBe('Banrural');
    expect(solicitudDeCobro(edicion({ ...base, medio: 'efectivo' }))).not.toHaveProperty('bancoDelCheque');
  });

  it('un anticipo de servicio lleva su contrato, la fecha pactada y el recibo de anticipo', () => {
    const solicitud = solicitudDeCobro(
      edicion({
        monto: '800',
        medio: 'efectivo',
        naturaleza: 'servicio',
        referenciaDeContrato: 'Contrato 12',
        fechaPactada: '2027-01-15',
      }),
    );
    expect(solicitud.anticipo).toEqual({
      naturaleza: 'servicio',
      referenciaDeContrato: 'Contrato 12',
      fechaPactadaDePrestacion: '2027-01-15',
    });
  });

  it('con facturas aplicadas no manda anticipo aunque haya quedado una naturaleza elegida', () => {
    const solicitud = solicitudDeCobro(edicion({ naturaleza: 'bien', aplicado: { a: '5' }, medio: 'efectivo' }));
    expect(solicitud).not.toHaveProperty('anticipo');
  });

  it('manda las retenciones nuevas con su motivo solo si lo hay', () => {
    const solicitud = solicitudDeCobro(
      edicion({
        forma: 'solo_retenciones',
        aplicado: { a: '15' },
        retencionesNuevas: [
          { cargoId: 'a', regla: 'iva_otro_agente', base: '100', monto: '15', motivo: '' },
          { cargoId: 'a', regla: 'iva_exportador', base: '10', monto: '1.50', motivo: ' ajuste ' },
        ],
      }),
    );
    expect(solicitud.retencionesNuevas[0]).not.toHaveProperty('motivo');
    expect(solicitud.retencionesNuevas[1]!.motivo).toBe('ajuste');
  });
});

describe('clase del recibo de un anticipo (§24.8-I)', () => {
  it('se envía la elegida solo cuando no hay facturas de dónde deducirla', () => {
    const anticipo = edicion({ monto: '50', medio: 'efectivo', naturaleza: 'bien', claseDelSaldo: 'pago_de_control' });
    expect(solicitudDeCobro(anticipo).claseDelSaldoAFavor).toBe('pago_de_control');
    const conFactura = { ...anticipo, aplicado: { a: '5' } };
    expect(solicitudDeCobro(conFactura)).not.toHaveProperty('claseDelSaldoAFavor');
  });
});

describe('un «cubre» mal escrito (NUM-2b)', () => {
  it.each(['1.234', '-5'])('«%s» no convierte el dinero en anticipo y marca las cifras', (cubre) => {
    const resumen = resumenDelCobro({ ...edicionInicialDeCobro('c'), monto: '1,000.00', aplicado: { a: cubre } });

    expect([resumen.esAnticipo, resumen.malEscrito]).toEqual([false, true]);
  });
});
