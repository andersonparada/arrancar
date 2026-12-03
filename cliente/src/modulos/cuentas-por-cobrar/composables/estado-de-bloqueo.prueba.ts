import { describe, expect, it, vi } from 'vitest';
import {
  almacenDeBloqueo,
  desvioPorBloqueo,
  RUTA_DEL_MOSTRADOR,
  hayBloqueo,
  marcarBloqueo,
  quitarBloqueo,
  type AlmacenDeBloqueo,
} from './estado-de-bloqueo';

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

  it('la marca vive en localStorage: la comparten las pestañas nuevas y sobrevive al cierre', () => {
    const local = almacenEnMemoria();
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', almacenEnMemoria());
    expect(almacenDeBloqueo()).toBe(local);
    vi.unstubAllGlobals();
  });

  it('con bloqueo, cualquier otra ruta desvía al mostrador; el mostrador y sin bloqueo pasan', () => {
    const almacen = almacenEnMemoria();
    const paso = (destino: string | undefined, mostradorAccesible = true) => ({ destino, mostradorAccesible });
    expect(desvioPorBloqueo(almacen, 'u1', paso('inicio'))).toBeNull();
    marcarBloqueo(almacen, 'u1');
    expect(desvioPorBloqueo(almacen, 'u1', paso('inicio'))).toBe(RUTA_DEL_MOSTRADOR);
    expect(desvioPorBloqueo(almacen, 'u1', paso(undefined))).toBe(RUTA_DEL_MOSTRADOR);
    expect(desvioPorBloqueo(almacen, 'u1', paso(RUTA_DEL_MOSTRADOR))).toBeNull();
    expect(desvioPorBloqueo(almacen, 'u2', paso('inicio'))).toBeNull();
  });

  it('no desvía si el usuario no puede entrar en el mostrador ni hacia las pantallas que lo explican', () => {
    const almacen = almacenEnMemoria();
    marcarBloqueo(almacen, 'u1');
    const sinAcceso = { destino: 'inicio', mostradorAccesible: false };
    expect(desvioPorBloqueo(almacen, 'u1', sinAcceso)).toBeNull();
    expect(desvioPorBloqueo(almacen, 'u1', { destino: 'iniciar-sesion', mostradorAccesible: true })).toBeNull();
  });

  it('con el mostrador accesible, elegir empresa y sin permiso también desvían al mostrador', () => {
    const almacen = almacenEnMemoria();
    marcarBloqueo(almacen, 'u1');
    for (const destino of ['elegir-empresa', 'sin-permiso']) {
      expect(desvioPorBloqueo(almacen, 'u1', { destino, mostradorAccesible: true })).toBe(RUTA_DEL_MOSTRADOR);
    }
  });
});
