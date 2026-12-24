import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import { loQueFaltaDeLasNuevas } from './faltantes-de-nuevas';

const conCarlos = () => {
  const dia = edicion.diaVacio();
  const vecindad = { departamentoCodigo: '05', municipioCodigo: '01' };
  edicion.agregarNueva(dia, { nombres: 'Carlos', vecindad, horasDeJornada: 8 });
  return { dia, persona: dia.personas[0]!, ficha: dia.personas[0]!.nueva! };
};

describe('lo que falta de una persona nueva', () => {
  it('dice su nombre y todo lo que falta', () => {
    expect(loQueFaltaDeLasNuevas(conCarlos().dia)).toBe(
      'Carlos: faltan el apellido, el sexo y la fecha de nacimiento o declarar que es mayor de edad.',
    );
  });

  it('cuando es un solo dato, lo dice en singular', () => {
    const { dia, ficha } = conCarlos();
    Object.assign(ficha, { apellidos: 'Paz', declaraMayoriaDeEdad: true });

    expect(loQueFaltaDeLasNuevas(dia)).toBe('Carlos Paz: falta el sexo.');
  });

  it('si empezó antes, pide por qué', () => {
    const { dia, persona, ficha } = conCarlos();
    Object.assign(ficha, { apellidos: 'Paz', sexo: 'M', declaraMayoriaDeEdad: true });
    persona.primerDia = '2027-01-11';

    expect(loQueFaltaDeLasNuevas(dia, '2027-01-12')).toContain('por qué empezó antes');
    persona.motivoDelPrimerDia = 'Se olvidó anotarlo';
    expect(loQueFaltaDeLasNuevas(dia, '2027-01-12')).toBeNull();
  });
});
