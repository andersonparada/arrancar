import { describe, expect, it } from 'vitest';
import {
  exigirAbonoQueSeAplica,
  exigirCargoDisponible,
  exigirFechaDeAplicacion,
  exigirLineasValidas,
  exigirMontosQueCaben,
  fechaMinimaDeAplicacion,
  motivoValido,
} from './aplicacion-de-abono.js';
import type { DocumentoPorCobrar } from './documento-por-cobrar.js';
import { repartirAbono } from './reparto-de-abono.js';
import { resumirSaldos, saldoDeCargo, saldoLibreDeAbono } from './saldos.js';

const CLIENTE = 'cliente-1';

function documento(cambios: Partial<DocumentoPorCobrar> = {}): DocumentoPorCobrar {
  return {
    id: crypto.randomUUID(),
    origen: 'libro_de_ventas',
    ingresadoEl: null,
    documentoId: null,
    clase: 'cargo',
    tipo: 'factura',
    clienteId: CLIENTE,
    serie: 'A',
    numero: '1',
    documentoAfectadoId: null,
    fechaEmision: '2026-03-10',
    vencimiento: '2026-04-10',
    totalCentavos: 10000,
    contrasenaDelCliente: null,
    fechaDeContrasena: null,
    fechaProbableDePago: null,
    estado: 'vigente',
    ...cambios,
  };
}

const sinMovimientos = {
  cobrosCentavos: 0,
  abonosCentavos: 0,
  retencionesCentavos: 0,
  ajustesCentavos: 0,
  castigosCentavos: 0,
  recuperacionesCentavos: 0,
};

describe('saldo derivado (§3.6)', () => {
  it('el cargo baja con cobros, notas, retenciones, ajustes y castigos, y sube con lo recuperado', () => {
    const saldo = saldoDeCargo(100000, {
      cobrosCentavos: 30000,
      abonosCentavos: 10000,
      retencionesCentavos: 1000,
      ajustesCentavos: 500,
      castigosCentavos: 20000,
      recuperacionesCentavos: 5000,
    });
    expect(saldo).toBe(100000 - 30000 - 10000 - 1000 - 500 - 20000 + 5000);
    expect(saldoDeCargo(100000, sinMovimientos)).toBe(100000);
  });

  it('el abono pierde lo aplicado y lo devuelto', () => {
    expect(saldoLibreDeAbono(10000, { aplicadoCentavos: 6000, devueltoCentavos: 1500 })).toBe(2500);
  });

  it('el resumen separa lo que se debe de lo que está a favor', () => {
    const resumen = resumirSaldos([
      { clase: 'cargo', saldoCentavos: 5000 },
      { clase: 'cargo', saldoCentavos: 2500 },
      { clase: 'abono', saldoCentavos: 1000 },
    ]);
    expect(resumen).toEqual({ deudaCentavos: 7500, aFavorCentavos: 1000, netoCentavos: 6500 });
    expect(resumirSaldos([{ clase: 'abono', saldoCentavos: 300 }]).netoCentavos).toBe(-300);
  });
});

describe('repartirAbono', () => {
  it('rebaja hasta el saldo de cada cargo en orden y deja libre lo que sobra', () => {
    const reparto = repartirAbono(10000, [
      { id: 'a', saldoCentavos: 6000 },
      { id: 'b', saldoCentavos: 0 },
      { id: 'c', saldoCentavos: 3000 },
    ]);
    expect(reparto.aplicaciones).toEqual([
      { cargoId: 'a', montoCentavos: 6000 },
      { cargoId: 'c', montoCentavos: 3000 },
    ]);
    expect(reparto.saldoLibreCentavos).toBe(1000);
  });

  it('no aplica más que el abono y no toca saldos negativos', () => {
    const reparto = repartirAbono(2500, [
      { id: 'a', saldoCentavos: -100 },
      { id: 'b', saldoCentavos: 9000 },
    ]);
    expect(reparto.aplicaciones).toEqual([{ cargoId: 'b', montoCentavos: 2500 }]);
    expect(reparto.saldoLibreCentavos).toBe(0);
  });
});

describe('aplicación a mano', () => {
  it('rechaza montos en cero y cargos repetidos, con el campo de la línea', () => {
    expect(() => exigirLineasValidas([{ cargoId: 'a', montoCentavos: 0 }])).toThrowError(
      expect.objectContaining({ codigo: 'monto_de_aplicacion_invalido' }) as Error,
    );
    expect(() =>
      exigirLineasValidas([
        { cargoId: 'a', montoCentavos: 100 },
        { cargoId: 'a', montoCentavos: 100 },
      ]),
    ).toThrowError(expect.objectContaining({ codigo: 'cargo_repetido' }) as Error);
  });

  it('solo un abono vigente se aplica y solo a un cargo vigente del mismo cliente', () => {
    const abono = documento({ clase: 'abono', tipo: 'nota_de_credito' });
    expect(() => exigirAbonoQueSeAplica(documento())).toThrowError(
      expect.objectContaining({ codigo: 'no_es_abono_con_saldo' }) as Error,
    );
    expect(() => exigirAbonoQueSeAplica({ ...abono, estado: 'anulado' })).toThrow();
    expect(() => exigirCargoDisponible(abono, documento(), 0)).not.toThrow();
    for (const cargo of [
      documento({ clienteId: 'otro' }),
      documento({ estado: 'anulado' }),
      documento({ clase: 'abono' }),
    ]) {
      expect(() => exigirCargoDisponible(abono, cargo, 0)).toThrowError(
        expect.objectContaining({ codigo: 'cargo_no_disponible' }) as Error,
      );
    }
  });

  it('un abono fiscal no se aplica a un cargo de control, ni al revés', () => {
    const fiscal = documento({ clase: 'abono', tipo: 'nota_de_credito' });
    const control = documento({ origen: 'venta_de_control', tipo: 'comprobante_interno' });
    expect(() => exigirCargoDisponible(fiscal, control, 0)).toThrowError(
      expect.objectContaining({ codigo: 'clases_distintas_sin_cruce' }) as Error,
    );
    const abonoDeControl = documento({ clase: 'abono', origen: 'venta_de_control', tipo: 'comprobante_interno' });
    expect(() => exigirCargoDisponible(abonoDeControl, documento(), 0)).toThrow();
    expect(() => exigirCargoDisponible(abonoDeControl, control, 0)).not.toThrow();
  });

  it('cada monto cabe en el saldo de su cargo y la suma, en el saldo libre del abono', () => {
    const cargo = documento();
    const cargos = new Map([[cargo.id, { documento: cargo, saldoCentavos: 5000 }]]);
    const abono = { documento: documento({ clase: 'abono' }), saldoLibreCentavos: 4000 };
    expect(() => exigirMontosQueCaben(abono, cargos, [{ cargoId: cargo.id, montoCentavos: 4000 }])).not.toThrow();
    expect(() => exigirMontosQueCaben(abono, cargos, [{ cargoId: cargo.id, montoCentavos: 5100 }])).toThrowError(
      expect.objectContaining({ codigo: 'aplicacion_excede_el_saldo' }) as Error,
    );
    expect(() => exigirMontosQueCaben(abono, cargos, [{ cargoId: cargo.id, montoCentavos: 4100 }])).toThrowError(
      expect.objectContaining({ codigo: 'aplicacion_excede_el_abono' }) as Error,
    );
  });

  it('la fecha no es futura ni anterior a la emisión de ningún documento', () => {
    const documentos = [documento({ fechaEmision: '2026-03-10' }), documento({ fechaEmision: '2026-04-01' })];
    expect(fechaMinimaDeAplicacion(documentos)).toBe('2026-04-01');
    expect(() => exigirFechaDeAplicacion('2026-04-01', '2026-05-01', documentos)).not.toThrow();
    expect(() => exigirFechaDeAplicacion('2026-03-31', '2026-05-01', documentos)).toThrow();
    expect(() => exigirFechaDeAplicacion('2026-05-02', '2026-05-01', documentos)).toThrow();
  });

  it('el motivo de quitar una aplicación va de 1 a 300 caracteres', () => {
    expect(motivoValido('  Error de captura ')).toBe('Error de captura');
    expect(() => motivoValido('   ')).toThrow();
    expect(() => motivoValido('x'.repeat(301))).toThrow();
  });
});
