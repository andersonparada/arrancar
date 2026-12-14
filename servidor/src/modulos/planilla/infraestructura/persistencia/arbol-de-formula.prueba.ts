import { describe, expect, it } from 'vitest';
import { analizarFormula } from '../../dominio/formula/analizador.js';
import { leerArbolDeFormula } from './arbol-de-formula.esquema.js';

describe('árbol leído de la base', () => {
  it('lo que produce el analizador pasa el esquema sin cambios', () => {
    for (const texto of [
      '1',
      'min(SUELDO * 0.10, 500)',
      'si(afiliado_igss = 1, param.irtra_pct * devengado, redondear(salario_base / 30, 2))',
      '-(1 + 2) * max(1, 2, 3)',
    ]) {
      const arbol = analizarFormula(texto);
      expect(leerArbolDeFormula(JSON.parse(JSON.stringify(arbol)))).toEqual(arbol);
    }
  });

  it('rechaza lo que el analizador nunca produciría', () => {
    const sinTipo = { nombre: 'x' };
    const desconocido = { tipo: 'variable', nombre: 'otra' };
    const sobrante = { tipo: 'numero', escalado: '1', extra: true };
    const proto = JSON.parse('{"tipo":"variable","nombre":"__proto__"}');
    const funcion = { tipo: 'llamada', funcion: 'eval', argumentos: [] };

    for (const malo of [sinTipo, desconocido, sobrante, proto, funcion, null, 5, 'texto']) {
      expect(() => leerArbolDeFormula(malo)).toThrow();
    }
  });

  it('rechaza un árbol más hondo que el límite', () => {
    let nodo: unknown = { tipo: 'numero', escalado: '1' };
    for (let nivel = 0; nivel < 8; nivel += 1) {
      nodo = { tipo: 'operacion', operador: '+', izquierda: nodo, derecha: { tipo: 'numero', escalado: '1' } };
    }

    expect(() => leerArbolDeFormula(nodo)).toThrow();
  });

  it('rechaza un árbol con más de 64 nodos', () => {
    const hoja = { tipo: 'numero', escalado: '1' };
    const ancho = { tipo: 'llamada', funcion: 'max', argumentos: Array.from({ length: 64 }, () => hoja) };

    expect(() => leerArbolDeFormula(ancho)).toThrow();
  });
});
