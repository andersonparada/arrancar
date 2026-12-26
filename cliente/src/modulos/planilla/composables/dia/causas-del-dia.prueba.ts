import { describe, expect, it } from 'vitest';
import { causasDeUnaPersona, causasParaTodos, esSabado } from './causas-del-dia';
import { diaPropuesto, ponerMedioDia } from './edicion-del-dia';
import { pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';
import { sumasDelDia } from './textos-del-dia';

describe('por qué no fue el día entero', () => {
  it('el sábado ofrece primero «Así es nuestro sábado»; otro día, no', () => {
    expect(esSabado('2026-03-07')).toBe(true);
    expect(Object.values(causasParaTodos('2026-03-07'))[0]).toBe('Así es nuestro sábado');
    expect(causasParaTodos('2026-03-09')).not.toHaveProperty('horario_normal');
  });

  it('separa a quien se fue antes de cuando lo pidieron todos, sin «así quedamos»', () => {
    expect(causasDeUnaPersona('2026-03-07').acordado).toBe('Se fue antes');
    expect(causasParaTodos('2026-03-07').acordado).toBe('Ellos pidieron salir antes');
  });

  it('lo que se va a guardar dice cuántos quedan con la jornada normal del sábado', () => {
    const dia = diaPropuesto(pantallaDePrueba());
    ponerMedioDia(dia, dia.personas[0]!, true);
    dia.causaComun = 'horario_normal';
    dia.tarjetas = [];

    expect(sumasDelDia(dia, porId([]))).toContain('Sábado de jornada normal: 1 persona');
  });
});
