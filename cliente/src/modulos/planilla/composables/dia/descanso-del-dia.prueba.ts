import { describe, expect, it } from 'vitest';
import { franjaDelDia, notaDeDescanso } from './descanso-del-dia';

const navidad = { descanso: 'si' as const, asueto: 'Navidad' };
const libre = { descanso: 'si' as const };
const medio = { descanso: 'mas_de_medio_dia' as const, asueto: 'Nochebuena' };

describe('la franja de antes de marcar quién vino', () => {
  it('nombra el asueto cuando es de toda la lista', () => {
    expect(franjaDelDia([navidad, navidad], '2026-12-25')).toBe(
      'Viernes 25: asueto (Navidad). Marque solo a quienes vinieron a trabajar. A quien no marque no le queda falta.',
    );
  });

  it('dice el descanso de todos y el medio asueto', () => {
    expect(franjaDelDia([libre, libre], '2026-12-27')).toContain('Domingo 27: día de descanso.');
    expect(franjaDelDia([medio], '2026-12-24')).toContain('Jueves 24: asueto desde el mediodía.');
  });

  it('con la lista repartida no hay franja: se dice en cada fila', () => {
    expect(franjaDelDia([libre, {}], '2026-12-26')).toBeNull();
    expect(franjaDelDia([navidad, libre], '2026-12-25')).toBeNull();
    expect(notaDeDescanso(libre)).toBe('Hoy le toca descanso');
    expect(notaDeDescanso(navidad)).toBe('Hoy es su asueto (Navidad)');
    expect(notaDeDescanso({})).toBeNull();
  });

  it('en un día corriente no dice nada', () => {
    expect(franjaDelDia([{}, {}], '2026-12-22')).toBeNull();
    expect(franjaDelDia([], '2026-12-25')).toBeNull();
  });
});
