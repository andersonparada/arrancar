import { describe, expect, it } from 'vitest';
import type { PlantillaDeSoporte, UsoDeVersion } from '../../servicios/tipos-de-plantillas-de-soporte';
import {
  FORMA_DE_CLAVE,
  ordenarBases,
  ordenarVersiones,
  resumenDeEstado,
  textoDeAccion,
  textoDePruebas,
  textoDeUso,
  tieneDeFabrica,
  usoDeLaBase,
} from './historia-de-plantillas';

const sinUso: UsoDeVersion = { cuentas: 0, formatos: 0, chequeras: 0, formatosProbados: 0, chequerasProbadas: 0 };
const conUso: UsoDeVersion = { cuentas: 2, formatos: 1, chequeras: 5, formatosProbados: 1, chequerasProbadas: 2 };

const base = (clave: string, nombre: string): PlantillaDeSoporte => ({
  clave,
  uso: sinUso,
  ultima: {
    clave,
    numero: 1,
    accion: 'publicar',
    nombre,
    descripcion: '',
    huella: 'v1:x',
    activa: true,
    motivo: null,
    creadaEn: '2026-12-02T00:00:00Z',
    creadaPor: null,
  },
});

describe('historia de plantillas', () => {
  it('describe el uso con singular y plural, y dice cuando nadie la usa', () => {
    expect(textoDeUso(sinUso)).toBe('Nadie la usa');
    expect(textoDeUso(conUso)).toBe('2 cuentas, 1 formato, 5 chequeras');
    expect(textoDeUso({ ...conUso, cuentas: 1, chequeras: 1 })).toBe('1 cuenta, 1 formato, 1 chequera');
  });

  it('cuenta cuántos de los que la usan ya están probados', () => {
    expect(textoDePruebas(sinUso)).toBe('Sin pruebas que cuidar');
    expect(textoDePruebas(conUso)).toBe('3 de 6 ya probados');
  });

  it('ordena las bases por nombre sin distinguir tildes ni mayúsculas, y la historia de la más nueva a la más vieja', () => {
    const ordenadas = ordenarBases([base('c', 'Zeta'), base('a', 'árbol'), base('b', 'Banco')]);
    expect(ordenadas.map((b) => b.clave)).toEqual(['a', 'b', 'c']);
    expect(ordenarVersiones([{ numero: 1 }, { numero: 3 }, { numero: 2 }]).map((v) => v.numero)).toEqual([3, 2, 1]);
  });

  it('solo ofrece volver a la de fábrica en las bases de la semilla', () => {
    expect(tieneDeFabrica('cheque_suelto')).toBe(true);
    expect(tieneDeFabrica('cheque_banco_x')).toBe(false);
  });

  it('acepta claves bien escritas y rechaza las demás', () => {
    expect(FORMA_DE_CLAVE.test('cheque_banco_x')).toBe(true);
    expect(FORMA_DE_CLAVE.test('Cheque')).toBe(false);
    expect(FORMA_DE_CLAVE.test('ab')).toBe(false);
    expect(FORMA_DE_CLAVE.test('1cheque')).toBe(false);
  });

  it('explica qué pasa con quienes la usan antes de inactivar o volver a la de fábrica', () => {
    expect(resumenDeEstado('inactivar', 'Cheque suelto', conUso)).toContain(
      '2 cuentas, 1 formato, 5 chequeras la usan',
    );
    expect(resumenDeEstado('inactivar', 'Cheque suelto', sinUso)).not.toContain('Hoy:');
    expect(resumenDeEstado('de-fabrica', 'Cheque suelto', conUso)).toContain('cada una la adopta y vuelve a probar');
    expect(resumenDeEstado('reactivar', 'Cheque suelto', conUso)).toContain('volverá a ofrecerse');
  });

  it('nombra cada acción de la historia', () => {
    expect(textoDeAccion('de_fabrica')).toBe('Vuelta a la de fábrica');
    expect(textoDeAccion('publicar')).toBe('Publicada');
  });
});

describe('usoDeLaBase', () => {
  it('suma el uso de todas las versiones', () => {
    expect(usoDeLaBase([{ uso: conUso }, { uso: conUso }, { uso: sinUso }])).toEqual({
      cuentas: 4,
      formatos: 2,
      chequeras: 10,
      formatosProbados: 2,
      chequerasProbadas: 4,
    });
    expect(usoDeLaBase([])).toEqual(sinUso);
  });
});
