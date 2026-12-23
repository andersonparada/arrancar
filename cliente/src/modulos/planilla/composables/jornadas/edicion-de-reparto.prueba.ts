import { describe, expect, it } from 'vitest';
import type { PersonaSugerida } from '../../servicios/jornadas.api';
import {
  cuadra,
  loQueFalta,
  parteDeAsistente,
  parteDeSugerida,
  partesPropuestas,
  repartirUnidades,
  textoDeLoQueFalta,
  tocarPersona,
} from './edicion-de-reparto';
import {
  asistentesAEnviar,
  avisosAntesDeGuardar,
  errorDeLaPersonaEntera,
  erroresDeLaParte,
  erroresDeLasNuevas,
  notasDeLaParte,
} from './partes-que-se-envian';
import { personaNueva } from '../trabajadores/edicion-de-alta-rapida';
import { parteDeNueva } from './parte-de-nueva';
import type { DatosParaLasAltas } from '../../servicios/jornadas.api';

const persona = (id: string, datos: Partial<PersonaSugerida> = {}): PersonaSugerida => ({
  trabajadorId: id,
  nombre: id,
  codigo: id,
  tipoDePago: 'jornal',
  cobraLasUnidades: true,
  estuvoEnLaUltima: true,
  registrado: '0.00',
  conAusencia: false,
  ...datos,
});

const jornada = { personas: 3, jornales: '2.50', unidades: '14.00' };

describe('repartir una jornada', () => {
  it('un toque pone un día, otro medio y el tercero quita', () => {
    const uno = tocarPersona([], persona('a'), 'tarea');
    expect(uno[0]?.jornales).toBe('1');
    const medio = tocarPersona(uno, persona('a'), 'tarea');
    expect(medio[0]?.jornales).toBe('0.5');
    expect(tocarPersona(medio, persona('a'), 'tarea')).toEqual([]);
  });

  it('no pone a quien ya tiene el día, y con medio registrado solo cabe medio', () => {
    expect(tocarPersona([], persona('a', { registrado: '1.00' }), 'tarea')).toEqual([]);
    expect(tocarPersona([], persona('a', { registrado: '0.50' }), 'tarea')[0]?.jornales).toBe('0.5');
  });

  it('marca a los de la última vez solo si caben', () => {
    const tres = [persona('a'), persona('b'), persona('c', { estuvoEnLaUltima: false })];
    expect(partesPropuestas(tres, 2, 'tarea')).toHaveLength(2);
    expect(partesPropuestas(tres, 1, 'tarea')).toHaveLength(0);
  });

  it('dice lo que falta y lo que sobra, sin errores de redondeo', () => {
    expect(textoDeLoQueFalta(loQueFalta(jornada, []), 'caja')).toBe('Faltan 3 personas, 2.5 jornales y 14 de caja');
    const demas = ['a', 'b', 'c', 'd'].map((id) => parteDeSugerida(persona(id), 'tarea'));
    expect(textoDeLoQueFalta(loQueFalta(jornada, demas), 'caja')).toBe(
      'Faltan 14 de caja. Sobran 1 persona y 1.5 jornales',
    );
  });

  it('en partes iguales la última ajusta y queda cuadrado', () => {
    const partes = ['a', 'b', 'c'].map((id) => parteDeSugerida(persona(id), 'tarea'));
    partes[2]!.jornales = '0.5';
    const repartidas = repartirUnidades(partes, '14', 'partes_iguales');
    expect(repartidas.map((p) => p.unidades)).toEqual(['4.66', '4.66', '4.68']);
    expect(cuadra(loQueFalta(jornada, repartidas), repartidas)).toBe(true);
    expect(repartirUnidades(partes, '10', 'segun_jornales').map((p) => p.unidades)).toEqual(['4', '4', '2']);
  });

  it('manda la forma de pago solo de quien es mixto y tiene unidades', () => {
    const mixto = { ...parteDeSugerida(persona('a', { tipoDePago: 'mixto' }), 'dia_y_tarea'), unidades: '2' };
    const jornal = parteDeSugerida(persona('b'), 'tarea');
    expect(asistentesAEnviar([mixto, jornal])).toEqual([
      { trabajadorId: 'a', jornales: '1', unidades: '2', sePagaPor: 'dia_y_tarea' },
      { trabajadorId: 'b', jornales: '1', unidades: null },
    ]);
  });

  it('avisa de las unidades que no se pagan', () => {
    const parte = { ...parteDeSugerida(persona('a', { cobraLasUnidades: false }), 'tarea'), unidades: '3' };
    expect(notasDeLaParte(parte, true)[0]).toContain('de control');
  });

  it('pone en su tarjeta los errores de quien se da de alta', () => {
    const vieja = parteDeSugerida(persona('a'), 'tarea');
    const nueva = { ...vieja, clave: 'n', trabajadorId: null, nueva: personaNueva(1) };
    expect(erroresDeLasNuevas({ 'asistentes.1.personaNueva.sexo': 'Elija.' }, [vieja, nueva])).toEqual({
      'personas.0.sexo': 'Elija.',
    });
  });

  it('lleva cada error `asistentes.N` al campo de su persona', () => {
    const errores = {
      'asistentes.1.primerDia': 'No puede ser posterior.',
      'asistentes.1.motivoDelPrimerDia': 'Escriba por qué.',
      'asistentes.1': 'Alguien que ya existe o nuevo.',
      'asistentes.10.unidades': 'Otra persona.',
      asistentes: 'La lista.',
    };
    const suyos = erroresDeLaParte(errores, 1);
    expect(suyos).toMatchObject({ primerDia: 'No puede ser posterior.', motivoDelPrimerDia: 'Escriba por qué.' });
    expect(suyos.unidades).toBeUndefined();
    expect(errorDeLaPersonaEntera(suyos)).toBe('Alguien que ya existe o nuevo.');
    expect(erroresDeLaParte(errores, -1)).toEqual({});
  });

  it('los errores siguen a su persona aunque se quite otra después de guardar', () => {
    const vieja = parteDeSugerida(persona('a'), 'tarea');
    const nueva = { ...vieja, clave: 'n', trabajadorId: null, nueva: personaNueva(1) };
    const errores = { 'asistentes.1.personaNueva.sexo': 'Elija.' };
    expect(erroresDeLasNuevas(errores, [nueva], [vieja.clave, nueva.clave])).toEqual({ 'personas.0.sexo': 'Elija.' });
  });

  it('conserva la forma de pago guardada de quien no sale en las sugerencias', () => {
    const guardada = parteDeAsistente(
      {
        trabajadorId: 'z',
        nombre: 'Zoe',
        codigo: 'z',
        jornales: '1',
        unidades: '4.00',
        sePagaPor: 'dia_y_tarea',
        altaEnElReparto: false,
      },
      'tarea',
    );
    expect(asistentesAEnviar([guardada])[0]).toMatchObject({ sePagaPor: 'dia_y_tarea' });
  });

  it('antes de guardar dice a quién no se le pagan las tareas', () => {
    const jornal = { ...parteDeSugerida(persona('Ana', { cobraLasUnidades: false }), 'tarea'), unidades: '3' };
    const sueldo = {
      ...parteDeSugerida(persona('Luis', { tipoDePago: 'sueldo', cobraLasUnidades: false }), 'tarea'),
      unidades: '1',
    };
    const [primero, segundo] = avisosAntesDeGuardar([jornal, sueldo]);
    expect(primero).toContain('se les paga el día; sus tareas quedan anotadas, pero no se pagan: Ana');
    expect(segundo).toContain('su sueldo ya las paga: Luis');
  });

  it('manda el primer día solo de quien lo tiene anotado', () => {
    const nueva = { ...parteDeSugerida(persona('a'), 'tarea'), trabajadorId: null, nueva: personaNueva(1) };
    expect(asistentesAEnviar([nueva])[0]).not.toHaveProperty('primerDia');
    const antes = { ...nueva, primerDia: '2026-03-02', motivoDelPrimerDia: ' Llegó antes ' };
    expect(asistentesAEnviar([antes])[0]).toMatchObject({ primerDia: '2026-03-02', motivoDelPrimerDia: 'Llegó antes' });
  });

  const puestoMixto: DatosParaLasAltas = {
    cuadrillaId: 'c',
    fecha: '2026-03-03',
    vigenteDesde: '2026-01-01',
    faltaParaElPlazo: [],
    jornadasAnteriores: [],
    jornadasAnterioresFueraDeAlcance: 0,
    altasConJornadasAnteriores: 'avisar',
    tipoDePago: 'mixto',
    cobraLasUnidades: true,
    jornadaAntigua: false,
  };

  it.each(['tarea', 'dia_y_tarea'] as const)(
    'a quien se da de alta con puesto mixto se le propone lo configurado (%s)',
    (mixto) => {
      const nueva = { ...parteDeNueva(personaNueva(1), puestoMixto, mixto), unidades: '2' };
      expect(nueva.sePagaPor).toBe(mixto);
      expect(asistentesAEnviar([nueva])[0]).toMatchObject({ sePagaPor: mixto });
    },
  );

  it('sin los datos del puesto no manda forma de pago: decide el servidor', () => {
    const nueva = { ...parteDeNueva(personaNueva(1), null, 'dia_y_tarea'), unidades: '2' };
    expect(asistentesAEnviar([nueva])[0]).not.toHaveProperty('sePagaPor');
  });

  it('antes de guardar dice a qué mixtos no se les paga el día', () => {
    const solo = { ...parteDeSugerida(persona('Ana', { tipoDePago: 'mixto' }), 'tarea'), unidades: '2' };
    const ambos = { ...parteDeSugerida(persona('Luis', { tipoDePago: 'mixto' }), 'dia_y_tarea'), unidades: '2' };
    const sinUnidades = parteDeSugerida(persona('Eva', { tipoDePago: 'mixto' }), 'tarea');
    expect(avisosAntesDeGuardar([solo, ambos, sinUnidades])).toEqual([
      'A estas personas se les pagan solo sus tareas; el día queda anotado, pero no se paga: Ana.',
    ]);
  });
});
