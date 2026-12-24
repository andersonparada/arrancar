import { describe, expect, it } from 'vitest';
import { ETIQUETAS_DE_CLASE } from './etiquetas';

/** La lista del servidor, leída de su fuente: es la que manda qué clases llegan al kardex. */
const fuentes = import.meta.glob<string>('../../../../../../servidor/src/modulos/inventarios/dominio/documento.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const clasesDelServidor = (): string[] => {
  const lista = /CLASES_DE_DOCUMENTO = \[([^\]]*)\]/.exec(Object.values(fuentes)[0] ?? '')?.[1] ?? '';
  return [...lista.matchAll(/'([a-z_]+)'/g)].map((coincidencia) => coincidencia[1]!);
};

describe('nombre de las clases de documento (4C2)', () => {
  it('ninguna clase del servidor se ve con su código interno', () => {
    expect(clasesDelServidor().length).toBeGreaterThan(10);
    expect(clasesDelServidor().filter((clase) => !(clase in ETIQUETAS_DE_CLASE))).toEqual([]);
    expect(ETIQUETAS_DE_CLASE.saldo_inicial).toBe('Saldo inicial');
  });
});
