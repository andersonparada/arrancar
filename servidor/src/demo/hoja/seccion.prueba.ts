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

  it('avisa que un ensayo no sirve para enseñar y pone cada minuto en su fila', () => {
    const seccion = {
      titulo: 'Finca',
      usuarios: ['`fincaduena`'],
      minutos: [{ minutos: '0–1', usuario: 'fincaduena', abrir: 'Inicio | portada', cifras: ['Q1.00', 'Q2.00'] }],
      aMano: [],
    };
    const texto = hojaEnTexto({ dia: '2026-12-21', aviso: 'No sirve para enseñar.' }, [seccion]);
    expect(texto).toContain('**AVISO: No sirve para enseñar.**');
    expect(texto).toContain('| 0–1 | `fincaduena` | Inicio / portada | Q1.00<br>Q2.00 |');
    expect(texto).not.toContain('A mano:');
    expect(hojaEnTexto({ dia: '2027-01-04', aviso: null }, [])).not.toContain('AVISO');
  });
});
