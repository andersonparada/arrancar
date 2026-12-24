import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { PorAtender, PrecioPendiente } from '../../servicios/dias-de-cuadrilla.tipos';
import * as atencion from './edicion-de-atencion';
import { delPeriodo, queHayQueHacer, textoDePrecio } from './textos-de-pendientes';

const precio: PrecioPendiente = {
  formaDeLaborId: 'corte',
  labor: 'Corte',
  forma: 'destajo',
  unidad: 'caja',
  localidadId: 'finca',
  personas: 12,
  cantidad: '180.00',
  desde: '2027-01-14',
};
const porRevisar: PorAtender = {
  tipo: 'por_revisar',
  diaId: 'dia',
  cuadrilla: 'La uno',
  fecha: '2027-01-12',
  asistenciaId: 'a',
  trabajadorId: 't',
  nombre: 'Juan Pérez',
  revisionId: 'r',
  causa: 'horas_sobre_el_maximo',
  horas: '2.00',
};

beforeEach(() => setActivePinia(createPinia()));

describe('los pendientes del día', () => {
  it('el precio que falta dice cuánto espera', () => {
    expect(textoDePrecio(precio, null)).toBe('Corte, por caja: 12 personas, 180 cajas, desde el 14/01/2027.');
  });

  it('en una planilla van solo los de su período', () => {
    const todos = { precios: [precio], porAtender: [porRevisar] };

    expect(delPeriodo(todos, { desde: '2027-01-01', hasta: '2027-01-13' })).toEqual({
      precios: [],
      porAtender: [porRevisar],
    });
  });

  it('dice qué hay que hacer', () => {
    expect(queHayQueHacer(porRevisar)).toBe('2 h pasan del máximo del día');
    expect(queHayQueHacer({ ...porRevisar, tipo: 'sin_labor' })).toBe('vino y quedó sin labor');
  });
});

describe('atender', () => {
  it('el descanso o asueto solo se puede marcar como pagado aparte', () => {
    const edicion = atencion.atencionNueva('revision', { ...porRevisar, causa: 'descanso_o_asueto' });

    expect(edicion.atencion).toBe('pagada_aparte');
    expect(atencion.sePuedeComoExtra('descanso_o_asueto')).toBe(false);
  });

  it('pide concepto, monto y motivo antes de enviar', () => {
    const edicion = { ...atencion.atencionNueva('revision', porRevisar), atencion: 'pagada_aparte' as const };

    expect(atencion.queFaltaAlAtender(edicion)).toContain('concepto');
    Object.assign(edicion, { conceptoId: 'c', monto: '1,200.5' });
    expect(atencion.queFaltaAlAtender(edicion)).toContain('motivo');
    edicion.motivo = 'Se le pagó en efectivo';
    expect(atencion.queFaltaAlAtender(edicion)).toBeNull();
    expect(atencion.atencionAEnviar(edicion)).toEqual({
      atencion: 'pagada_aparte',
      motivo: 'Se le pagó en efectivo',
      conceptoId: 'c',
      monto: '1200.5',
    });
  });
});
