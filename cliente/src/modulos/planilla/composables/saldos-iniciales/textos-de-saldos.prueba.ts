import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { saldoDeEjemplo } from './soporte-de-saldos.soporte';
import {
  detallesDeSaldo,
  filtrarSaldos,
  mensajeDeEliminar,
  resumenDeLaCarga,
  totalDeProvisiones,
} from './textos-de-saldos';

beforeEach(() => setActivePinia(createPinia()));

describe('textos de los saldos iniciales', () => {
  it('suma las provisiones sin errores de redondeo', () => {
    expect(totalDeProvisiones(saldoDeEjemplo())).toBe('600.60');
  });

  it('la tarjeta dice los días y no inventa lo que no hay', () => {
    const detalles = detallesDeSaldo(saldoDeEjemplo());
    expect(detalles.find((d) => d.etiqueta === 'Vacaciones pendientes')?.valor).toBe('7.5 días');
  });

  it('dice los días gozados por adelantado solo si los hay', () => {
    const valorDe = (dias: string | null) =>
      detallesDeSaldo(saldoDeEjemplo({ diasGozadosACuenta: dias })).find((d) => d.etiqueta === 'Gozadas por adelantado')
        ?.valor;

    expect(valorDe('5.00')).toBe('5 días');
    expect(valorDe(null)).toBeUndefined();
    expect(valorDe('0.00')).toBeUndefined();
  });

  it('busca por nombre o código sin distinguir tildes ni mayúsculas', () => {
    const saldos = [
      saldoDeEjemplo(),
      saldoDeEjemplo({ id: 's2', trabajadorNombre: 'José Pérez', trabajadorCodigo: 'T-002' }),
    ];
    expect(filtrarSaldos(saldos, 'jose').map((s) => s.id)).toEqual(['s2']);
    expect(filtrarSaldos(saldos, 't-001').map((s) => s.id)).toEqual(['s1']);
    expect(filtrarSaldos(saldos, '  ')).toHaveLength(2);
  });

  it('el aviso de eliminar nombra a la persona', () => {
    expect(mensajeDeEliminar(saldoDeEjemplo())).toContain('Ana López');
  });

  it('el resumen distingue una persona de varias', () => {
    expect(resumenDeLaCarga(1)).toBe('1 persona con saldo cargado');
    expect(resumenDeLaCarga(0)).toBe('0 personas con saldo cargado');
  });
});
