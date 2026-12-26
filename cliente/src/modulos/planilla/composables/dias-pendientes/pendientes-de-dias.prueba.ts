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

/** Las causas como las declara el servidor, leídas de su código: si allá cambia un nombre, esta prueba lo dice. */
const DEL_SERVIDOR = import.meta.glob<string>(
  '../../../../../../servidor/src/modulos/planilla/dominio/dias-de-cuadrilla/datos-del-dia.ts',
  { query: '?raw', import: 'default', eager: true },
);
const causasDelServidor = () => {
  const lista = /CAUSAS_DE_REVISION = \[([^\]]*)\]/.exec(Object.values(DEL_SERVIDOR)[0]!)![1]!;
  return [...lista.matchAll(/'([a-z_]+)'/g)].map(([, causa]) => causa as PorAtender['causa']);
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

  it('dice cada una de las causas que manda el servidor, y no se rompe con una nueva', () => {
    const de = (causa: PorAtender['causa']) => queHayQueHacer({ ...porRevisar, causa });

    expect(causasDelServidor().map(de)).toEqual([
      'trabajó en día de descanso o asueto',
      '2 h pasan del máximo del día',
      '2 h extra en una labor peligrosa',
      '2 h extra el mismo día de una tarea',
      '2 h después de la salida',
    ]);
    expect(de('otra' as never)).toBe('hay algo por revisar');
  });
});

describe('atender', () => {
  it('el descanso o asueto propone pagar con recargo, sin escribir nada', () => {
    const edicion = atencion.atencionNueva('revision', { ...porRevisar, causa: 'descanso_o_asueto' });

    expect(edicion.atencion).toBe('pagada_con_recargo');
    expect(atencion.sePuedeComoExtra('descanso_o_asueto')).toBe(false);
    expect(atencion.queFaltaAlAtender(edicion)).toBeNull();
    expect(atencion.atencionAEnviar(edicion)).toEqual({
      atencion: 'pagada_con_recargo',
      motivo: atencion.MOTIVO_DEL_RECARGO,
    });
  });

  it('con recargo acepta otras horas y otro motivo, y revisa que estén bien escritos', () => {
    const edicion = atencion.atencionNueva('revision', { ...porRevisar, causa: 'descanso_o_asueto' });

    edicion.horas = 'cinco';
    expect(atencion.queFaltaAlAtender(edicion)).toContain('horas');
    edicion.horas = '5';
    edicion.motivo = 'corto';
    expect(atencion.queFaltaAlAtender(edicion)).toContain('motivo');
    edicion.motivo = 'Solo vino a regar por la mañana';
    expect(atencion.atencionAEnviar(edicion)).toEqual({
      atencion: 'pagada_con_recargo',
      motivo: 'Solo vino a regar por la mañana',
      horas: '5',
    });
  });

  it('las demás causas no ofrecen el recargo', () => {
    expect(atencion.sePagaConRecargo('horas_sobre_el_maximo')).toBe(false);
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
