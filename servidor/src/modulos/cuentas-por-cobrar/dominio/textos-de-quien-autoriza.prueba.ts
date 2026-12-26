import { describe, expect, it } from 'vitest';
import {
  mensajeDeAutorizacionPropia,
  textoDeLaVentana,
  type SituacionDeAutorizacion,
} from './textos-de-quien-autoriza.js';

const situacion = (cambios: Partial<SituacionDeAutorizacion>): SituacionDeAutorizacion => ({
  accion: 'cobro_directo_sobre_tope',
  caso: 'sola',
  personas: [],
  hasta: null,
  topeEnCentavos: 500_000,
  ...cambios,
});
const ana = { nombre: 'Ana Ruiz', debeCambiarContrasena: false };
const luis = { nombre: 'Luis Paz', debeCambiarContrasena: true };

describe('textos de quién autoriza', () => {
  it('a la única persona le dice que escriba los suyos, con el tope de la empresa', () => {
    expect(textoDeLaVentana(situacion({}))).toBe(
      'Este cobro pasa del tope de la empresa (Q 5,000.00). Usted es la única persona que puede autorizarlo: escriba su usuario y contraseña. Quedará marcado como autoaprobado.',
    );
  });

  it('habiendo otra persona da su nombre y avisa de la contraseña que le puso otro', () => {
    expect(textoDeLaVentana(situacion({ caso: 'otra', personas: [ana, luis], topeEnCentavos: null }))).toBe(
      'Pida a Ana Ruiz o Luis Paz (antes debe entrar y cambiar su contraseña) que escriba aquí su usuario y contraseña. Los suyos no sirven, porque hay otra persona que puede autorizarlo.',
    );
  });

  it('cambia «cobro» por la operación, también en femenino', () => {
    const texto = textoDeLaVentana(situacion({ accion: 'anular_recibo', topeEnCentavos: null }));

    expect(texto).toContain('puede autorizarla');
    expect(texto).toContain('marcada como autoaprobada');
  });

  it('bloqueada, dice hasta qué fecha de Guatemala', () => {
    const hasta = new Date('2027-01-20T03:00:00Z');

    expect(textoDeLaVentana(situacion({ caso: 'bloqueada', hasta, topeEnCentavos: null }))).toContain(
      'No puede autorizarlo usted hasta el 19/01/2027',
    );
  });

  it('rechaza los datos propios nombrando a quien sí puede', () => {
    expect(mensajeDeAutorizacionPropia('cobro_directo_sobre_tope', [ana])).toBe(
      'No puede autorizar su propio cobro, porque Ana Ruiz también puede hacerlo. Pídale que escriba su usuario y contraseña.',
    );
    expect(mensajeDeAutorizacionPropia('retiro', [ana, { ...luis, debeCambiarContrasena: false }])).toContain(
      'porque Ana Ruiz y Luis Paz también pueden hacerlo',
    );
  });
});
