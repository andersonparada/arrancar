import { describe, expect, it } from 'vitest';
import {
  ayudaSegunModulos,
  CONTACTO_POR_OMISION,
  contactoDeSoporte,
  esRutaInterna,
  fraseDeQuien,
  resolverRequisitos,
  textoDelEnlace,
} from './ayuda-de-pantalla';

const todo = { puede: () => true, moduloActivo: () => true };
const nada = { puede: () => false, moduloActivo: () => false };

describe('esRutaInterna', () => {
  it.each(['/', '/roles', '/empresas/12?x=1'])('acepta %s', (ruta) => expect(esRutaInterna(ruta)).toBe(true));
  it.each([
    '//malo.com',
    '/\\malo.com',
    '/\t/x',
    '/\n/x',
    '/\\x',
    '/a b',
    '/a\u202Eb',
    '/a\u0000b',
    'https://malo.com',
    'roles',
    'javascript:alert(1)',
    '',
    undefined,
  ])('rechaza %s', (ruta) => expect(esRutaInterna(ruta)).toBe(false));
});

describe('contactoDeSoporte', () => {
  it('dice «Soporte: …» con el configurado sin espacios sobrantes', () =>
    expect(contactoDeSoporte('  WhatsApp 5555  ')).toBe('Soporte: WhatsApp 5555'));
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

  it('con el módulo apagado y sin `quien` se pide a soporte, aunque también falte el permiso', () => {
    expect(resolverRequisitos([requisito], nada)).toEqual([{ texto: 'Cree un rol', pedirA: 'soporte' }]);
  });

  it('un requisito sin ruta solo informa, para cualquier usuario', () => {
    const informativo = { texto: 'Tenga a mano su constancia del RTU' };
    expect(resolverRequisitos([informativo], todo)).toEqual([{ texto: informativo.texto }]);
    expect(resolverRequisitos([informativo], nada)).toEqual([{ texto: informativo.texto }]);
  });

  it('una ruta externa nunca se pinta ni manda a pedir nada', () => {
    expect(resolverRequisitos([{ texto: 'x', ruta: 'https://malo.com' }], todo)).toEqual([{ texto: 'x' }]);
    expect(resolverRequisitos([{ texto: 'x', ruta: 'https://malo.com', quien: 'soporte' }], nada)).toEqual([
      { texto: 'x' },
    ]);
  });

  it('sin requisitos devuelve una lista vacía', () => {
    expect(resolverRequisitos(undefined, nada)).toEqual([]);
  });
});

describe('fraseDeQuien y textoDelEnlace', () => {
  it('a soporte suma el contacto; a la cuenta no', () => {
    expect(fraseDeQuien('soporte', 'WhatsApp 1')).toBe('Esto lo activa soporte. Soporte: WhatsApp 1');
    expect(fraseDeQuien('soporte', '')).toBe(`Esto lo activa soporte. ${CONTACTO_POR_OMISION}`);
    expect(fraseDeQuien('cuenta', 'WhatsApp 1')).toBe('Pídalo a quien administra la cuenta.');
  });

  it('el enlace dice su destino', () => {
    expect(textoDelEnlace('Roles')).toBe('Ir a Roles');
    expect(textoDelEnlace(undefined)).toBe('Abrir');
  });
});

describe('ayudaSegunModulos', () => {
  const ayuda = {
    para: 'Para',
    preguntas: [
      { pregunta: 'Siempre', respuesta: 'r' },
      { pregunta: 'Con bancos', respuesta: 'r', requiereModulo: 'bancos' },
      { pregunta: 'Con alguno', respuesta: 'r', conAlgunModulo: ['bancos', 'planilla'] },
    ],
    terminos: ['empresa' as const],
  };
  const preguntas = (...activos: string[]) =>
    ayudaSegunModulos(ayuda, (clave) => activos.includes(clave)).preguntas?.map((p) => p.pregunta);

  it('omite las preguntas que piden un módulo apagado', () => {
    expect(preguntas()).toEqual(['Siempre']);
    expect(preguntas('planilla')).toEqual(['Siempre', 'Con alguno']);
    expect(preguntas('bancos')).toEqual(['Siempre', 'Con bancos', 'Con alguno']);
  });

  it('conserva lo demás y las palabras sin requisito', () => {
    expect(ayudaSegunModulos(ayuda, () => false)).toMatchObject({ para: 'Para', terminos: ['empresa'] });
  });
});
