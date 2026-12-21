import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AjusteDeRenta } from '../../servicios/cierres.api';
import {
  avisoDeDevengoAntiguo,
  devengoAntiguo,
  diasEntre,
  propuestaDeValor,
  textoDeReversion,
} from './ajustes-de-renta-del-cierre';

const ajuste = (cambios: Partial<AjusteDeRenta> = {}): AjusteDeRenta => ({
  ...{ contratoId: 'k1', numeroDeContrato: 3, articuloId: 'a1', articuloNombre: 'Maíz', unidad: 'quintal' },
  ...{ sentido: 'devengar', cantidad: '3.0000', cantidadPropuesta: '3.0000', valorUnitario: '5.000000' },
  ...{ monto: '15.00', motivo: null, fechaDelUltimoDevengo: '2026-08-01', porcentaje: '10.00', precioPropuesto: null },
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('devengo antiguo', () => {
  it('cuenta los días entre fechas', () => {
    expect(diasEntre('2026-08-01', '2026-12-20')).toBe(141);
  });

  it('pasa del umbral solo si hay más días que los configurados', () => {
    expect(devengoAntiguo(ajuste(), { fechaDelCierre: '2026-12-20', dias: 90 })).toBe(true);
    expect(devengoAntiguo(ajuste(), { fechaDelCierre: '2026-10-01', dias: 90 })).toBe(false);
  });

  it('con 0 días el aviso está apagado, y sin devengos o en reversión no aplica', () => {
    const cierre = { fechaDelCierre: '2026-12-20', dias: 0 };
    expect(devengoAntiguo(ajuste(), cierre)).toBe(false);
    const otro = { fechaDelCierre: '2026-12-20', dias: 90 };
    expect(devengoAntiguo(ajuste({ fechaDelUltimoDevengo: null }), otro)).toBe(false);
    expect(devengoAntiguo(ajuste({ sentido: 'revertir' }), otro)).toBe(false);
  });

  it('el aviso dice la fecha del último devengo', () => {
    expect(avisoDeDevengoAntiguo(ajuste())).toMatch(/^El último devengo es de .*2026.*; revise el valor\.$/);
  });
});

describe('texto del ajuste', () => {
  it('propone el valor con su origen, solo si el servidor lo mandó', () => {
    expect(propuestaDeValor(ajuste())).toBeNull();
    const conPrecio = ajuste({ precioPropuesto: { valor: '12.500000', origen: 'cosecha_reciente' } });
    expect(propuestaDeValor(conPrecio)).toMatchObject({ valor: '12.5' });
    expect(propuestaDeValor(conPrecio)?.texto).toMatch(/de la cosecha más reciente/);
  });

  it('la reversión dice cantidad, unidad, producto y porcentaje; el monto solo con costos.ver', () => {
    const revierte = ajuste({ sentido: 'revertir', cantidad: '-3.0000', monto: '-15.00' });
    expect(textoDeReversion(revierte)).toMatch(
      /Se revierten 3.* quintal de Maíz devengados de más frente al 10 %.*, por .*15/,
    );
    expect(textoDeReversion({ ...revierte, monto: null })).not.toMatch(/por/);
  });
});
