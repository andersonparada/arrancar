import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CorteDeTarjeta, type DatosDeCorte } from './corte-de-tarjeta.js';
import { CorteInvalido } from './errores-de-cortes.js';

const empresa = Identificador.desde<'Empresa'>('00000000-0000-4000-8000-0000000000aa');
const CUENTA = '00000000-0000-4000-8000-000000000001';

const datos = (cambios: Partial<DatosDeCorte> = {}): DatosDeCorte => ({
  fechaDeCorte: '2026-02-15',
  fechaLimiteDePago: '2026-03-07',
  saldoAlCorte: '2500.50',
  pagoMinimo: '250.00',
  pagoDeContado: '2500.50',
  observaciones: null,
  ...cambios,
});

describe('CorteDeTarjeta', () => {
  it('guarda lo transcrito y calcula el periodo de su fecha de corte', () => {
    const corte = CorteDeTarjeta.crear(empresa, CUENTA, datos({ observaciones: '  Estado de febrero  ' }));

    expect(corte.instantanea()).toMatchObject({ saldoAlCorte: '2500.50', observaciones: 'Estado de febrero' });
    expect(corte.periodo).toEqual({ anio: 2026, mes: 2 });
  });

  it('un corte que cae en sábado es válido: los emisores cortan cualquier día', () => {
    const corte = CorteDeTarjeta.crear(empresa, CUENTA, datos({ fechaDeCorte: '2026-02-14' }));

    expect(corte.instantanea().fechaDeCorte).toBe('2026-02-14');
  });

  it('el saldo a favor se transcribe negativo', () => {
    expect(() => CorteDeTarjeta.crear(empresa, CUENTA, datos({ saldoAlCorte: '-80.00' }))).not.toThrow();
  });

  it.each([
    ['la fecha límite anterior al corte', { fechaLimiteDePago: '2026-02-01' }],
    ['una fecha que no existe', { fechaDeCorte: '2026-02-31' }],
    ['un pago mínimo negativo', { pagoMinimo: '-1.00' }],
    ['un monto con tres decimales', { saldoAlCorte: '10.123' }],
  ])('rechaza %s', (_motivo, cambios) => {
    expect(() => CorteDeTarjeta.crear(empresa, CUENTA, datos(cambios))).toThrow(CorteInvalido);
  });

  it('dice si una corrección toca la fecha o el saldo, que la conciliación ya copió', () => {
    const corte = CorteDeTarjeta.crear(empresa, CUENTA, datos());

    expect(corte.cambiaLoConciliable(datos({ observaciones: 'otra' }))).toBe(false);
    expect(corte.cambiaLoConciliable(datos({ saldoAlCorte: '2500.51' }))).toBe(true);
    expect(corte.cambiaLoConciliable(datos({ fechaDeCorte: '2026-02-16' }))).toBe(true);
  });
});
