import { describe, expect, it } from 'vitest';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { fechaCorta, nombreDelMes, quetzales } from './formato.js';
import { hojaEnTexto, usuariosDe } from './seccion.js';

describe('la hoja para la reunión', () => {
  it('escribe las cifras y las fechas como se leen en voz alta', () => {
    expect([quetzales(819_376), quetzales(5), quetzales(-123_456_789)]).toEqual([
      'Q8,193.76',
      'Q0.05',
      '-Q1,234,567.89',
    ]);
    expect(fechaCorta('2027-01-04')).toBe('04/01/2027');
    expect(nombreDelMes('2026-12')).toBe('diciembre de 2026');
  });

  it('dice quién entra a cada empresa', () => {
    const oficina = CUENTAS_DE_DEMO[2]!;
    const [propietaria, auxiliar] = usuariosDe(oficina);
    expect(propietaria).toContain('`oficinacontadora` (Propietario)');
    expect(auxiliar).toContain('Jocotal');
    expect(auxiliar).not.toContain('Llovizna');
  });

  const seccion = {
    titulo: 'Finca',
    usuarios: ['`fincaduena`'],
    minutos: [
      { minutos: '0–1', usuario: 'fincaduena', titulo: 'La portada', pasos: ['Uno.', 'Dos.'], cifras: ['Q1.00'] },
    ],
    aMano: [],
  };

  it('pone cada minuto con su lista corta de pasos y de cifras', () => {
    const texto = hojaEnTexto({ dia: '2027-01-04', aviso: null }, [seccion]);
    expect(texto).toContain('### Min. 0–1 · La portada (`fincaduena`)\n\n1. Uno.\n2. Dos.\n\nCifras:\n\n- Q1.00');
    expect(texto).not.toContain('A mano');
  });

  it('dice al principio si ese día sirve para enseñar', () => {
    const si = hojaEnTexto({ dia: '2027-01-04', aviso: null }, []);
    const no = hojaEnTexto({ dia: '2026-12-21', aviso: 'Los meses quedan fuera de época.' }, []);
    expect(si).toContain('**SÍ sirve para enseñar: la demo se cargó para el 04/01/2027.**');
    expect(no).toContain('**NO sirve para enseñar. Los meses quedan fuera de época.**');
    expect(no.indexOf('NO sirve')).toBeLessThan(no.indexOf('Cómo leerla'));
  });
});
