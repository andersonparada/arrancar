import { describe, expect, it } from 'vitest';
import { diaVacio, personaSinFicha, type DiaEnEdicion, type PersonaDelDiaEnEdicion } from './edicion-del-dia';
import { avisoDeSinMarcar, conSinMarcar } from './sin-marcar-del-dia';

const persona = (ref: string, cambios: Partial<PersonaDelDiaEnEdicion> = {}): PersonaDelDiaEnEdicion => ({
  ...personaSinFicha({ clave: 1 } as never, 8),
  ref,
  trabajadorId: ref,
  nombre: ref,
  nueva: null,
  ...cambios,
});
const dia = (...personas: PersonaDelDiaEnEdicion[]): DiaEnEdicion => ({ ...diaVacio(), personas });

describe('quién quedó sin marcar', () => {
  it('se dice por su nombre y que no se le anota nada', () => {
    const texto = avisoDeSinMarcar(dia(persona('Ana'), persona('Luis', { situacion: null })));

    expect(texto).toContain('Sin marcar: Luis.');
    expect(texto).toContain('no se le anota nada');
  });

  it('no cuenta a quien ya está en una planilla o tiene el día anotado, ni cuando nadie trabajó', () => {
    const fuera = [
      persona('B', { situacion: null, candado: 'En planilla' }),
      persona('C', { situacion: null, yaAnotado: 1 }),
    ];

    expect(avisoDeSinMarcar(dia(persona('Ana'), ...fuera))).toBeNull();
    expect(
      avisoDeSinMarcar({ ...dia(persona('Ana'), persona('L', { situacion: null })), nadieTrabajo: true }),
    ).toBeNull();
    expect(avisoDeSinMarcar(dia(persona('L', { situacion: null })))).toBeNull();
  });

  it('en la barra va después de la comparación y no se repite en descanso', () => {
    const conUno = dia(persona('Ana'), persona('Luis', { situacion: null }));

    expect(conSinMarcar({ texto: '1 vino.', nota: 'El lunes 3 vinieron 2.' }, conUno).nota).toBe(
      'El lunes 3 vinieron 2. Sin marcar: Luis.',
    );
    expect(conSinMarcar({ texto: '1 vino. 1 sin marcar: no queda anotado.' }, conUno).nota).toBeUndefined();
  });
});
