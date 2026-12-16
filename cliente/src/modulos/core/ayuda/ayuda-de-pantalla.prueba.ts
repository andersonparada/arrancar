import { describe, expect, it } from 'vitest';
import { CONTACTO_POR_OMISION, contactoDeSoporte, esRutaInterna, resolverRequisitos } from './ayuda-de-pantalla';

const todo = { puede: () => true, moduloActivo: () => true };
const nada = { puede: () => false, moduloActivo: () => false };

describe('esRutaInterna', () => {
  it.each(['/', '/roles', '/empresas/12?x=1'])('acepta %s', (ruta) => expect(esRutaInterna(ruta)).toBe(true));
  it.each(['//malo.com', '/\\malo.com', 'https://malo.com', 'roles', 'javascript:alert(1)', '', undefined])(
    'rechaza %s',
    (ruta) => expect(esRutaInterna(ruta)).toBe(false),
  );
});

describe('contactoDeSoporte', () => {
  it('usa el configurado sin espacios sobrantes', () =>
    expect(contactoDeSoporte('  WhatsApp 5555  ')).toBe('WhatsApp 5555'));
  it.each(['', '   ', null, undefined])('cae al texto por omisión con %s', (valor) =>
    expect(contactoDeSoporte(valor)).toBe(CONTACTO_POR_OMISION),
  );
});

describe('resolverRequisitos', () => {
  const requisito = { texto: 'Cree un rol', ruta: '/roles', permiso: 'roles.ver', modulo: 'bancos' };

  it('deja el enlace si el usuario puede abrir la pantalla', () => {
    expect(resolverRequisitos([requisito], todo)).toEqual([{ texto: 'Cree un rol', ruta: '/roles' }]);
  });

  it('quita el enlace y dice a quién pedirlo si falta el permiso', () => {
    const sinPermiso = { puede: () => false, moduloActivo: () => true };
    expect(resolverRequisitos([requisito], sinPermiso)).toEqual([{ texto: 'Cree un rol', pedirA: 'cuenta' }]);
  });

  it('quita el enlace si el módulo no está activo y respeta `quien`', () => {
    const resuelto = resolverRequisitos([{ ...requisito, quien: 'soporte' }], {
      puede: () => true,
      moduloActivo: () => false,
    });
    expect(resuelto).toEqual([{ texto: 'Cree un rol', pedirA: 'soporte' }]);
  });

  it('ignora una ruta externa aunque tenga todos los permisos', () => {
    expect(resolverRequisitos([{ texto: 'x', ruta: 'https://malo.com' }], todo)).toEqual([
      { texto: 'x', pedirA: 'cuenta' },
    ]);
  });

  it('sin requisitos devuelve una lista vacía', () => {
    expect(resolverRequisitos(undefined, nada)).toEqual([]);
  });
});
