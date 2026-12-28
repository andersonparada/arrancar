import { describe, expect, it } from 'vitest';
import { exigirAjusteDePrestacion } from './ajuste-de-prestacion.js';
import { exigirMesDeIgssAbierto } from '../aplicacion/casos-uso/planillas/dependencias-de-calculo.js';
import { AjusteDeLineaInvalido, LineaNoAjustable } from './errores-de-planilla.js';
import { MesDeIgssPresentado } from './declaraciones/errores-de-declaracion.js';

describe('ajuste en la planilla de una prestación anual', () => {
  it('solo baja lo calculado', () => {
    expect(() => exigirAjusteDePrestacion({ hayEmbargo: false, monto: 100, tope: 100 })).not.toThrow();
    expect(() => exigirAjusteDePrestacion({ hayEmbargo: false, monto: 101, tope: 100 })).toThrow(AjusteDeLineaInvalido);
  });

  it('con un embargo en el recibo no se ajusta', () => {
    expect(() => exigirAjusteDePrestacion({ hayEmbargo: true, monto: 50, tope: 100 })).toThrow(LineaNoAjustable);
  });
});

describe('el mes del IGSS ya presentado', () => {
  const presentado = { mesDeIgssPresentado: async () => true } as never;
  const mesDeSeguridadSocial = '2027-07-01';

  it('no estorba a una prestación anual, que no cotiza', async () => {
    await expect(
      exigirMesDeIgssAbierto(presentado, { tipo: 'bono_14', mesDeSeguridadSocial }),
    ).resolves.toBeUndefined();
  });

  it('sigue deteniendo a la ordinaria', async () => {
    await expect(exigirMesDeIgssAbierto(presentado, { tipo: 'ordinaria', mesDeSeguridadSocial })).rejects.toThrow(
      MesDeIgssPresentado,
    );
  });
});
