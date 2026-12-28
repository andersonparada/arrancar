import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import type { RespaldoParaSoporte } from '../../servicios/respaldo.api';
import { debeAvisar, detalleDeRespaldo } from './aviso-de-respaldo';

const respaldo: RespaldoParaSoporte = {
  vigilado: true,
  alDia: false,
  legible: true,
  ultimoLocal: null,
  ultimoExterno: null,
  problemas: [],
};

describe('detalle del respaldo para soporte', () => {
  it('dice qué copia anda mal, por qué y cuándo fue la última buena', () => {
    const lineas = detalleDeRespaldo({
      ...respaldo,
      problemas: [
        { copia: 'local', problema: 'nunca', motivo: null },
        { copia: 'externa', problema: 'fallo', motivo: 'destino' },
      ],
    });

    expect(lineas).toEqual([
      'La copia en el servidor nunca se ha hecho.',
      'La copia fuera del servidor falló: el destino externo no está disponible.',
      'Última buena en el servidor: nunca. Fuera: nunca.',
    ]);
  });

  it('con fechas, la línea no termina en dos puntos seguidos', () => {
    setActivePinia(createPinia());
    const instante = '2026-12-20T06:36:00.000Z';
    const lineas = detalleDeRespaldo({ ...respaldo, ultimoLocal: instante, ultimoExterno: instante });

    expect(lineas.at(-1)).not.toContain('..');
  });

  it('de la nube dice su plazo, y no nombra la carpeta externa que no se usa', () => {
    const sinExterna: RespaldoParaSoporte = { ...respaldo, ultimoNube: null };
    delete sinExterna.ultimoExterno;

    const lineas = detalleDeRespaldo({
      ...sinExterna,
      problemas: [{ copia: 'nube', problema: 'atrasado', motivo: null, horas: 48 }],
    });

    expect(lineas).toEqual([
      'La copia en la nube está atrasada: la última buena tiene más de 48 horas.',
      'Última buena en el servidor: nunca. En la nube: nunca.',
    ]);
  });

  it('un código que no conoce manda al registro', () => {
    const [linea] = detalleDeRespaldo({
      ...respaldo,
      problemas: [{ copia: 'local', problema: 'fallo', motivo: 'otro' }],
    });

    expect(linea).toContain('revise el registro del respaldo');
  });

  it('lo que no se puede leer se dice sin fechas', () => {
    expect(detalleDeRespaldo({ ...respaldo, legible: false })).toHaveLength(1);
  });
});

describe('quién ve el aviso', () => {
  it('la empresa solo si el servidor lo dice; soporte, siempre que no esté al día', () => {
    const empresa = { vigilado: true, alDia: false };

    expect(debeAvisar({ ...empresa, avisar: false })).toBe(false);
    expect(debeAvisar({ ...empresa, avisar: true })).toBe(true);
    expect(debeAvisar(respaldo)).toBe(true);
    expect(debeAvisar({ ...respaldo, alDia: true })).toBe(false);
    expect(debeAvisar(null)).toBe(false);
  });
});
