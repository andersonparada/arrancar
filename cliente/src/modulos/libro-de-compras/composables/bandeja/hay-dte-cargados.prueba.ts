import { describe, expect, it } from 'vitest';
import { VACIO_DE_LA_BANDEJA, vacioDePendientes } from '../../textos-de-la-bandeja';
import { hayDteCargados } from './hay-dte-cargados';

const conTotal = (total: number) => () => Promise.resolve({ total });

describe('los pendientes vacíos de la bandeja de la SAT (2O8)', () => {
  it('con DTE ya registrados no dice que todavía no hay ninguno', async () => {
    const hayDte = await hayDteCargados('pendiente', 0, conTotal(3));

    expect(vacioDePendientes(hayDte).titulo).toBe('No hay DTE pendientes de registrar');
  });

  it('el texto de bienvenida queda para cuando nunca se cargó ninguno', async () => {
    const hayDte = await hayDteCargados('pendiente', 0, conTotal(0));

    expect(vacioDePendientes(hayDte)).toBe(VACIO_DE_LA_BANDEJA);
  });

  it('con pendientes, o en otra pestaña, no pregunta nada', async () => {
    const noDebe = () => Promise.reject(new Error('no debía preguntar'));

    expect(await hayDteCargados('pendiente', 2, noDebe)).toBe(true);
    expect(await hayDteCargados('registrado', 0, noDebe)).toBe(true);
  });
});
