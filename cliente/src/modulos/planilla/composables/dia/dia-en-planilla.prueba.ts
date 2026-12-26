import { describe, expect, it } from 'vitest';
import { diaPropuesto } from './edicion-del-dia';
import { pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { algunosNombres, todosEnPlanilla } from './textos-del-dia';

describe('un día que ya está en planilla', () => {
  it('nombra a tres y cuenta los demás, para que quepa en el celular', () => {
    expect(algunosNombres(['Ana', 'Beto', 'Carla', 'Dani', 'Eva'])).toBe('Ana, Beto, Carla y 2 más');
    expect(algunosNombres(['Ana', 'Beto'])).toBe('Ana y Beto');
  });

  it('solo se queda sin nada que guardar cuando todos están bloqueados', () => {
    const dia = diaPropuesto(pantallaDePrueba());
    expect(todosEnPlanilla(dia)).toBe(false);

    for (const persona of dia.personas) persona.candado = 'En la planilla';
    expect(todosEnPlanilla(dia)).toBe(true);
  });
});
