import { describe, expect, it } from 'vitest';
import {
  datosDeTerminacion,
  pideConstanciaDeRenuncia,
  TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD,
  terminacionAbierta,
  terminacionCerrada,
} from './edicion-de-cambios-de-ficha';

describe('terminar la relación desde la ficha', () => {
  it('la ventana se abre con la casilla de inamovilidad sin marcar', () => {
    expect(terminacionAbierta()).toEqual({
      abierta: true,
      fechaDeFin: '',
      causaDeFin: null,
      confirmoSinInamovilidad: false,
      confirmoRenunciaEscritaYVoluntaria: false,
    });
    expect(terminacionCerrada().abierta).toBe(false);
  });

  it('manda la casilla marcada junto con la fecha y la causa', () => {
    const edicion = {
      ...terminacionAbierta(),
      fechaDeFin: '2026-12-15',
      causaDeFin: 'renuncia' as const,
      confirmoSinInamovilidad: true,
    };
    expect(datosDeTerminacion(edicion)).toEqual({
      fechaDeFin: '2026-12-15',
      causaDeFin: 'renuncia',
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: false,
    });
  });

  it('la casilla de renuncia solo se pide en renuncia y mutuo acuerdo, y solo viaja marcada en ellos', () => {
    expect(pideConstanciaDeRenuncia('renuncia', true)).toBe(true);
    expect(pideConstanciaDeRenuncia('mutuo_acuerdo', true)).toBe(true);
    expect(pideConstanciaDeRenuncia('despido_justificado', true)).toBe(false);
    expect(pideConstanciaDeRenuncia('renuncia', false)).toBe(false);
    const marcada = { ...terminacionAbierta(), confirmoRenunciaEscritaYVoluntaria: true, fechaDeFin: '2026-12-15' };
    expect(datosDeTerminacion({ ...marcada, causaDeFin: 'renuncia' }).confirmoRenunciaEscritaYVoluntaria).toBe(true);
    expect(datosDeTerminacion({ ...marcada, causaDeFin: 'otra' }).confirmoRenunciaEscritaYVoluntaria).toBe(false);
  });

  it('sin marcar la casilla manda falso: el servidor rechaza la terminación', () => {
    const edicion = { ...terminacionAbierta(), fechaDeFin: '2026-12-15', causaDeFin: 'renuncia' as const };
    expect(datosDeTerminacion(edicion).confirmoSinInamovilidad).toBe(false);
  });

  it('el texto de la casilla nombra todas las protecciones que da el abogado', () => {
    for (const cita of ['151 c y 153', '209 y 223', '380', '66 a 68']) {
      expect(TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD).toContain(cita);
    }
  });
});
