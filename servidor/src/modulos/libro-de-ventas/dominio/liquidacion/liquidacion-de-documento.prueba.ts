import { describe, expect, it } from 'vitest';
import { armarLiquidaciones, type DocumentoALiquidar, type EntradaDeLiquidacion } from './liquidacion-de-documento.js';

const FACTURA: DocumentoALiquidar = {
  id: 'd1',
  empresaId: 'e1',
  tipo: 'factura',
  total: 11200,
  destino: null,
};
const SIN_RETENCIONES = { retencionesCentavos: 0, tieneBancos: false, conTurno: true };

const entrada = (cambios: Partial<EntradaDeLiquidacion> = {}): EntradaDeLiquidacion => ({
  clase: 'contado_caja',
  monto: 11200,
  cuentaBancariaId: null,
  referencia: null,
  motivoSinContraprestacion: null,
  motivo: null,
  ...cambios,
});

describe('armarLiquidaciones', () => {
  it('sin turno rechaza la clase de caja y admite valores por depositar', () => {
    const sinTurno = { ...SIN_RETENCIONES, conTurno: false };
    expect(() => armarLiquidaciones(FACTURA, [entrada()], sinTurno)).toThrow(
      expect.objectContaining({ codigo: 'clase_de_caja_sin_turno' }),
    );
    const [valores] = armarLiquidaciones(FACTURA, [entrada({ clase: 'valores_por_depositar' })], sinTurno);
    expect(valores?.clase).toBe('valores_por_depositar');
  });

  it('sin entradas no arma nada', () => {
    expect(armarLiquidaciones(FACTURA, [], SIN_RETENCIONES)).toEqual([]);
  });

  it('una factura de contado queda liquidada con su clase y su monto', () => {
    const [liquidacion] = armarLiquidaciones(FACTURA, [entrada()], SIN_RETENCIONES);
    expect(liquidacion).toMatchObject({ momento: 'registro', clase: 'contado_caja', monto: 11200, documentoId: 'd1' });
  });

  it('lo liquidado más las retenciones de la misma transacción es el total', () => {
    const entradas = [entrada({ monto: 10000 })];
    expect(
      armarLiquidaciones(FACTURA, entradas, { retencionesCentavos: 1200, tieneBancos: false, conTurno: true }),
    ).toHaveLength(1);
    expect(() => armarLiquidaciones(FACTURA, entradas, SIN_RETENCIONES)).toThrow(
      expect.objectContaining({ codigo: 'liquidacion_no_cuadra' }),
    );
  });

  it('permite repartir en dos clases, pero no repetir una', () => {
    const mitad = 5600;
    const dos = [entrada({ monto: mitad }), entrada({ clase: 'por_cobrar_sin_cartera', monto: mitad })];
    expect(armarLiquidaciones(FACTURA, dos, SIN_RETENCIONES)).toHaveLength(2);
    const repetida = [entrada({ monto: mitad }), entrada({ monto: mitad })];
    expect(() => armarLiquidaciones(FACTURA, repetida, SIN_RETENCIONES)).toThrow(
      expect.objectContaining({ codigo: 'liquidacion_repetida' }),
    );
  });

  it('una factura no admite clases de devolución ni una nota, clases de cargo', () => {
    expect(() => armarLiquidaciones(FACTURA, [entrada({ clase: 'devuelto_caja' })], SIN_RETENCIONES)).toThrow(
      expect.objectContaining({ codigo: 'clase_de_liquidacion_no_corresponde' }),
    );
    const nota = { ...FACTURA, tipo: 'nota_de_credito' as const };
    expect(() => armarLiquidaciones(nota, [entrada()], SIN_RETENCIONES)).toThrow(
      expect.objectContaining({ codigo: 'clase_de_liquidacion_no_corresponde' }),
    );
    expect(
      armarLiquidaciones(nota, [entrada({ clase: 'devuelto_valores_por_depositar' })], SIN_RETENCIONES),
    ).toHaveLength(1);
  });

  it('un documento con destino no se liquida, ni un recibo', () => {
    const conDestino = { ...FACTURA, destino: 'cuentas-por-cobrar' as const };
    expect(() => armarLiquidaciones(conDestino, [entrada()], SIN_RETENCIONES)).toThrow(
      expect.objectContaining({ codigo: 'liquidacion_con_destino' }),
    );
    expect(() => armarLiquidaciones({ ...FACTURA, tipo: 'recibo' }, [entrada()], SIN_RETENCIONES)).toThrow(
      expect.objectContaining({ codigo: 'documento_no_se_liquida' }),
    );
  });

  it('el monto debe ser un entero de centavos mayor que cero', () => {
    for (const monto of [0, -5, 10.5]) {
      expect(() => armarLiquidaciones(FACTURA, [entrada({ monto })], SIN_RETENCIONES)).toThrow(
        expect.objectContaining({ codigo: 'monto_de_liquidacion_invalido' }),
      );
    }
  });

  describe('cuenta bancaria', () => {
    const banco = entrada({ clase: 'contado_banco', cuentaBancariaId: 'c1' });

    it('con Bancos activo la clase de banco la exige', () => {
      const sinCuenta = entrada({ clase: 'contado_banco' });
      expect(() =>
        armarLiquidaciones(FACTURA, [sinCuenta], { retencionesCentavos: 0, tieneBancos: true, conTurno: true }),
      ).toThrow(expect.objectContaining({ codigo: 'cuenta_bancaria_requerida' }));
      const [liquidacion] = armarLiquidaciones(FACTURA, [banco], {
        retencionesCentavos: 0,
        tieneBancos: true,
        conTurno: true,
      });
      expect(liquidacion!.cuentaBancariaId).toBe('c1');
    });

    it('sin Bancos la cuenta queda nula y mandar una es un error', () => {
      expect(armarLiquidaciones(FACTURA, [entrada({ clase: 'contado_banco' })], SIN_RETENCIONES)).toHaveLength(1);
      expect(() => armarLiquidaciones(FACTURA, [banco], SIN_RETENCIONES)).toThrow(
        expect.objectContaining({ codigo: 'cuenta_bancaria_no_aplica' }),
      );
    });

    it('otra clase no lleva cuenta', () => {
      const conCuenta = entrada({ cuentaBancariaId: 'c1' });
      expect(() =>
        armarLiquidaciones(FACTURA, [conCuenta], { retencionesCentavos: 0, tieneBancos: true, conTurno: true }),
      ).toThrow(expect.objectContaining({ codigo: 'cuenta_bancaria_no_aplica' }));
    });

    it('una venta puede caer en dos cuentas bancarias', () => {
      const dos = [
        entrada({ clase: 'contado_banco', cuentaBancariaId: 'c1', monto: 5600 }),
        entrada({ clase: 'contado_banco', cuentaBancariaId: 'c2', monto: 5600 }),
      ];
      expect(
        armarLiquidaciones(FACTURA, dos, { retencionesCentavos: 0, tieneBancos: true, conTurno: true }),
      ).toHaveLength(2);
    });
  });

  describe('sin dinero', () => {
    it('la compensación y la permuta exigen su motivo', () => {
      for (const clase of ['compensacion', 'en_especie']) {
        expect(() => armarLiquidaciones(FACTURA, [entrada({ clase })], SIN_RETENCIONES)).toThrow(
          expect.objectContaining({ codigo: 'motivo_de_liquidacion_requerido' }),
        );
        const conMotivo = entrada({ clase, motivo: 'Compra de insumos al mismo cliente' });
        expect(armarLiquidaciones(FACTURA, [conMotivo], SIN_RETENCIONES)).toHaveLength(1);
      }
    });

    it('sin contraprestación exige uno de los motivos de la lista, y solo ahí', () => {
      const sinMotivo = entrada({ clase: 'sin_contraprestacion' });
      expect(() => armarLiquidaciones(FACTURA, [sinMotivo], SIN_RETENCIONES)).toThrow(
        expect.objectContaining({ codigo: 'motivo_sin_contraprestacion_invalido' }),
      );
      const raro = entrada({ clase: 'sin_contraprestacion', motivoSinContraprestacion: 'regalo' });
      expect(() => armarLiquidaciones(FACTURA, [raro], SIN_RETENCIONES)).toThrow(
        expect.objectContaining({ codigo: 'motivo_sin_contraprestacion_invalido' }),
      );
      const fuera = entrada({ motivoSinContraprestacion: 'donacion' });
      expect(() => armarLiquidaciones(FACTURA, [fuera], SIN_RETENCIONES)).toThrow(
        expect.objectContaining({ codigo: 'motivo_sin_contraprestacion_invalido' }),
      );
      for (const motivo of [
        'retiro_de_propietario',
        'autoconsumo',
        'muestras_y_promocion',
        'donacion',
        'faltante_de_inventario',
      ]) {
        const valida = entrada({ clase: 'sin_contraprestacion', motivoSinContraprestacion: motivo });
        expect(armarLiquidaciones(FACTURA, [valida], SIN_RETENCIONES)).toHaveLength(1);
      }
    });
  });

  it('la referencia y el motivo no pasan de su largo ni van en blanco', () => {
    expect(() => armarLiquidaciones(FACTURA, [entrada({ referencia: 'x'.repeat(101) })], SIN_RETENCIONES)).toThrow(
      expect.objectContaining({ codigo: 'referencia_de_liquidacion_invalida' }),
    );
    expect(() => armarLiquidaciones(FACTURA, [entrada({ referencia: '   ' })], SIN_RETENCIONES)).toThrow(
      expect.objectContaining({ codigo: 'referencia_de_liquidacion_invalida' }),
    );
  });

  describe('factura especial recibida', () => {
    const fesp: DocumentoALiquidar = { ...FACTURA, tipo: 'factura_especial_recibida' };

    it('carga como cualquier factura, con Σ + IVA retenido + ISR retenido = total', () => {
      const parcial = [entrada({ monto: 9000 })];
      expect(
        armarLiquidaciones(fesp, parcial, { retencionesCentavos: 2200, tieneBancos: false, conTurno: true }),
      ).toHaveLength(1);
    });

    it('sin sus retenciones no se registra', () => {
      expect(() => armarLiquidaciones(fesp, [entrada()], SIN_RETENCIONES)).toThrow(
        expect.objectContaining({ codigo: 'fesp_sin_sus_retenciones' }),
      );
    });
  });
});
