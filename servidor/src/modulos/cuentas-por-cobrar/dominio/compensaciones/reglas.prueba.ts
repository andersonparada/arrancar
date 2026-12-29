import { describe, expect, it } from 'vitest';
import {
  acuerdoDeAnulacion,
  exigirFecha,
  exigirLados,
  exigirRespaldo,
  repartir,
  retencionSinDescontarDe,
  soloLosQueCaben,
} from './reglas.js';

const linea = (montoCentavos: number, cargoId = 'a') => ({ cargoId, montoCentavos });

describe('reglas de la compensación', () => {
  it('cada lado lleva de 1 a 100 documentos y los dos suman lo mismo', () => {
    const muchos = Array.from({ length: 101 }, (_, i) => linea(1, String(i)));
    expect(() => exigirLados([], [linea(1)])).toThrow(/1 a 100/);
    expect(() => exigirLados(muchos, [linea(101)])).toThrow(/1 a 100/);
    expect(() => exigirLados([linea(100)], [linea(99)])).toThrow(/sumar lo mismo/);
    expect(() => exigirLados([linea(60), linea(40, 'b')], [linea(100)])).not.toThrow();
  });

  it('la fecha no es futura y de otro mes pide motivo', () => {
    const hoy = '2027-03-10';
    expect(() => exigirFecha({ fecha: '2027-03-11', hoy })).toThrow(/futura/);
    expect(() => exigirFecha({ fecha: '2027-02-28', hoy })).toThrow(/otro mes/);
    expect(() => exigirFecha({ fecha: '2027-02-28', hoy, motivoDeLaFecha: 'Se firmó entonces' })).not.toThrow();
    expect(() => exigirFecha({ fecha: '2027-03-01', hoy })).not.toThrow();
  });

  it('la escritura y el contrato llevan número y fecha', () => {
    expect(() => exigirRespaldo({ tipoDeRespaldo: 'liquidacion_firmada' })).not.toThrow();
    expect(() => exigirRespaldo({ tipoDeRespaldo: 'escritura_publica', numeroDeRespaldo: '12' })).toThrow(/fecha/);
  });

  it('anular pide el acuerdo de ambos o el error de registro, no los dos', () => {
    expect(() => acuerdoDeAnulacion({ porErrorDeRegistro: false })).toThrow(/acuerdo/);
    expect(() => acuerdoDeAnulacion({ referenciaDeAnulacion: 'A-1', porErrorDeRegistro: true })).toThrow(/acuerdo/);
    expect(acuerdoDeAnulacion({ referenciaDeAnulacion: ' A-1 ', porErrorDeRegistro: false })).toBe('A-1');
    expect(acuerdoDeAnulacion({ porErrorDeRegistro: true })).toBeNull();
  });

  it('reparte el total del documento más viejo al más nuevo', () => {
    expect(repartir(150, [100, 100, 100])).toEqual([100, 50, 0]);
  });

  it('la retención informada se busca por documento; las de saldos iniciales, todas juntas', () => {
    const pendientes = { porDocumento: new Map([['d', 500]]), deSaldosIniciales: 70 };
    expect(retencionSinDescontarDe({ documentoId: 'd', origen: 'venta' }, pendientes)).toBe(500);
    expect(retencionSinDescontarDe({ documentoId: null, origen: 'venta_de_control' }, pendientes)).toBe(0);
    expect(retencionSinDescontarDe({ documentoId: null, origen: 'saldo_inicial' }, pendientes)).toBe(70);
  });

  it('propone como máximo 100 documentos por lado, sin contar los que no llevan nada', () => {
    const caben = soloLosQueCaben([0, ...Array.from({ length: 101 }, () => 1)]);
    expect(caben.filter((monto) => monto > 0)).toHaveLength(100);
    expect(caben.at(-1)).toBe(0);
  });
});
