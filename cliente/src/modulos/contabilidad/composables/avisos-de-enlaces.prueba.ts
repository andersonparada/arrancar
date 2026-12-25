import { describe, expect, it } from 'vitest';
import { bloquesDeEnlaces, contarPendientes, resumenDeEnlaces } from './edicion-de-enlaces';
import { rolDePrueba as rol } from './roles-de-prueba';

const enlace = () => ({
  id: 'e1',
  rol: 'x',
  llave: null,
  llaveNombre: null,
  cuentaId: 'c1',
  cuentaCodigo: '1.1',
  cuentaNombre: 'Caja',
});

describe('lo que hace falta y lo que solo si se usa', () => {
  const proveedores = rol('proveedores');
  const reserva = rol('reserva_legal', { haceFalta: false, segunOperacion: true });
  const enlazado = rol('x', { enlaces: [enlace()] });

  it('cuenta aparte las cuentas de cada marca', () => {
    expect(contarPendientes([proveedores, reserva, enlazado], {})).toEqual({ hacenFalta: 1, soloSiLasUsa: 1 });
  });

  it('el aviso dice las dos cifras', () => {
    expect(resumenDeEnlaces({ hacenFalta: 2, soloSiLasUsa: 3 })).toBe(
      'Hacen falta 2 cuentas, y 3 más, solo si las usa.',
    );
    expect(resumenDeEnlaces({ hacenFalta: 1, soloSiLasUsa: 0 })).toBe('Hace falta 1 cuenta.');
    expect(resumenDeEnlaces({ hacenFalta: 0, soloSiLasUsa: 1 })).toContain('solo si las usa: 1 cuenta.');
    expect(resumenDeEnlaces({ hacenFalta: 0, soloSiLasUsa: 0 })).toBe('Todos los roles tienen su cuenta.');
  });

  it('al pedir solo lo que falta enseña primero lo que hace falta', () => {
    const bloques = bloquesDeEnlaces([reserva, proveedores, enlazado], {}, true);

    expect(bloques.map(({ titulo }) => titulo)).toEqual(['Hacen falta', 'Solo si las usa']);
    expect(bloques[0]?.grupos.flatMap((g) => g.roles.map((r) => r.rol))).toEqual(['proveedores']);
    expect(bloquesDeEnlaces([proveedores, enlazado], {}, false).map(({ titulo }) => titulo)).toEqual([null]);
  });
});
