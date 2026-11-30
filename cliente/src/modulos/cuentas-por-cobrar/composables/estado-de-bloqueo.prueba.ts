import { describe, expect, it } from 'vitest';
import { hayBloqueo, marcarBloqueo, quitarBloqueo, type AlmacenDeBloqueo } from './estado-de-bloqueo';

function almacenEnMemoria(): AlmacenDeBloqueo {
  const datos = new Map<string, string>();
  return {
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => void datos.set(clave, valor),
    removeItem: (clave) => void datos.delete(clave),
  };
}

const almacenQueFalla: AlmacenDeBloqueo = {
  getItem: () => {
    throw new Error('sin acceso');
  },
  setItem: () => {
    throw new Error('sin acceso');
  },
  removeItem: () => {
    throw new Error('sin acceso');
  },
};

describe('estado de bloqueo del mostrador', () => {
  it('un bloqueo anotado sigue ahí al volver a abrir el mostrador', () => {
    const almacen = almacenEnMemoria();
    marcarBloqueo(almacen, 'u1');

    expect(hayBloqueo(almacen, 'u1')).toBe(true);
  });

  it('al entrar con usuario y contraseña se quita', () => {
    const almacen = almacenEnMemoria();
    marcarBloqueo(almacen, 'u1');
    quitarBloqueo(almacen);

    expect(hayBloqueo(almacen, 'u1')).toBe(false);
  });

  it('la marca de otro usuario no bloquea a quien entró después', () => {
    const almacen = almacenEnMemoria();
    marcarBloqueo(almacen, 'u1');

    expect(hayBloqueo(almacen, 'u2')).toBe(false);
  });

  it('sin usuario o sin almacenamiento no falla ni bloquea', () => {
    expect(hayBloqueo(null, 'u1')).toBe(false);
    expect(hayBloqueo(almacenEnMemoria(), undefined)).toBe(false);
    expect(() => marcarBloqueo(almacenQueFalla, 'u1')).not.toThrow();
    expect(() => quitarBloqueo(almacenQueFalla)).not.toThrow();
    expect(hayBloqueo(almacenQueFalla, 'u1')).toBe(false);
  });
});
