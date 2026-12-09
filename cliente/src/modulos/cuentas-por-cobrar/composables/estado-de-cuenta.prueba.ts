import { describe, expect, it } from 'vitest';
import { documentoDePrueba } from './documentos-por-cobrar.soporte';
import { totalesDelEstadoDeCuenta, totalesDelResultado, totalesSiEstaCompleto } from './estado-de-cuenta';

describe('totales del estado de cuenta', () => {
  const documentos = [
    documentoDePrueba({ id: 'a', saldo: '600.00' }),
    documentoDePrueba({ id: 'b', saldo: '250.50', vencido: true }),
    documentoDePrueba({ id: 'c', saldo: '0.00' }),
    documentoDePrueba({ id: 'd', clase: 'abono', tipo: 'nota_de_credito', saldo: '100.25' }),
    documentoDePrueba({ id: 'e', saldo: '999.00', estado: 'anulado' }),
  ];

  it('suma los saldos vigentes sin mezclar cargos con notas a favor', () => {
    expect(totalesDelEstadoDeCuenta(documentos)).toEqual({
      porCobrar: '850.50',
      vencido: '250.50',
      notasSinAplicar: '100.25',
      cargosConSaldo: 2,
    });
  });

  it('no suma centavos con decimales de punto flotante', () => {
    const lista = [documentoDePrueba({ saldo: '0.10' }), documentoDePrueba({ saldo: '0.20' })];
    expect(totalesDelEstadoDeCuenta(lista).porCobrar).toBe('0.30');
  });

  it('sin todos los documentos no da totales, para no mostrar una suma parcial', () => {
    expect(totalesSiEstaCompleto(documentos, 7)).toBeNull();
    expect(totalesSiEstaCompleto(documentos, 5)?.porCobrar).toBe('850.50');
  });

  describe('totales según el estado de la lista', () => {
    const base = { cargando: false, fallo: false, resultadoSinFiltros: true, documentos, total: 5 };
    it('los da con la lista cargada, sin filtros y completa', () => {
      expect(totalesDelResultado(base)?.porCobrar).toBe('850.50');
    });
    it('no los da mientras carga, ni si falló', () => {
      expect(totalesDelResultado({ ...base, cargando: true, documentos: [], total: 0 })).toBeNull();
      expect(totalesDelResultado({ ...base, fallo: true })).toBeNull();
    });
    it('no los da si los documentos se pidieron con filtros, aunque ya se quitaran', () => {
      expect(totalesDelResultado({ ...base, resultadoSinFiltros: false })).toBeNull();
    });
  });
});
