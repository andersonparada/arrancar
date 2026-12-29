import { describe, expect, it } from 'vitest';
import { costoDelTramo } from './devolucion-por-facturar.js';
import { planDeRebajaPorBonificacion, tramoDeBaja } from './baja-por-facturar.js';
import { DevolucionMayorQueLoPorFacturar } from './errores-de-por-facturar.js';
import {
  AVISO_DE_CONSTANCIA_DE_NEGATIVA,
  AVISO_DE_PAGO_POR_BANCO,
  AVISO_DE_PEDIR_FACTURA_PARA_EL_CREDITO,
  salidaSinFactura,
} from './sin-factura.js';

describe('no me van a dar factura', () => {
  it('a una persona individual, factura especial; si está inscrita pide la constancia', () => {
    expect(salidaSinFactura({ esPersonaIndividual: true, regimenDeIva: null }, null)).toEqual({
      documento: 'factura_especial',
      pideConstanciaDeNegativa: false,
      avisos: [AVISO_DE_PEDIR_FACTURA_PARA_EL_CREDITO],
    });
    expect(salidaSinFactura({ esPersonaIndividual: true, regimenDeIva: 'general' }, null).avisos).toContain(
      AVISO_DE_CONSTANCIA_DE_NEGATIVA,
    );
  });

  it('a una empresa, recibo; desde Q30,000 el pago va por banco', () => {
    const empresa = { esPersonaIndividual: false, regimenDeIva: 'general' };

    expect(salidaSinFactura(empresa, 2_999_999n)).toMatchObject({ documento: 'recibo' });
    expect(salidaSinFactura(empresa, 2_999_999n).avisos).not.toContain(AVISO_DE_PAGO_POR_BANCO);
    expect(salidaSinFactura(empresa, 3_000_000n).avisos).toContain(AVISO_DE_PAGO_POR_BANCO);
  });
});

describe('dar de baja', () => {
  const saldo = {
    ...{ movimientoId: 'm1', articuloId: 'a1', loteId: null, cantidad: 400_000n, costoCentavos: 1_000_000n },
    ...{ devuelta: 0n, ligada: 0n, deBaja: 0n, costoQuitado: 0n },
  };

  it('caso 21: dos sacos quitan Q500 de deuda y la bonificación los reparte en negativo', () => {
    const tramo = tramoDeBaja(saldo, 20_000n);

    expect(tramo.monto).toBe(50_000n);
    expect(costoDelTramo(saldo, 20_000n)).toBe(50_000n);
    expect(
      planDeRebajaPorBonificacion({ fecha: '2027-01-10', bajaId: 'b1', motivo: 'Regalados', tramo }),
    ).toMatchObject({
      clase: 'rebaja_de_costo',
      bodegaId: null,
      documentoDeOrigenId: 'b1',
      renglones: [{ movimientoDeOrigenId: 'm1', reparto: { parte: -50_000n } }],
    });
  });

  it('no deja quitar más de lo pendiente', () => {
    expect(() => tramoDeBaja({ ...saldo, ligada: 390_000n }, 20_000n)).toThrow(DevolucionMayorQueLoPorFacturar);
  });
});
