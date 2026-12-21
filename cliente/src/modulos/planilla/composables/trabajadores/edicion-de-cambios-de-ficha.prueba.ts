import { describe, expect, it } from 'vitest';
import {
  datosDeTerminacion,
  TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD,
  terminacionAbierta,
  terminacionCerrada,
  terminacionLista,
} from './edicion-de-cambios-de-ficha';

describe('terminar la relación desde la ficha', () => {
  it('la ventana se abre con la casilla de inamovilidad sin marcar', () => {
    expect(terminacionAbierta()).toEqual({
      abierta: true,
      fechaDeFin: '',
      causaDeFin: null,
      confirmoSinInamovilidad: false,
      constaPorEscrito: false,
    });
    expect(terminacionCerrada().abierta).toBe(false);
  });

  it('manda la casilla marcada junto con la fecha y la causa', () => {
    const edicion = {
      ...terminacionAbierta(),
      fechaDeFin: '2026-12-15',
      causaDeFin: 'despido_justificado' as const,
      confirmoSinInamovilidad: true,
    };
    expect(datosDeTerminacion(edicion)).toEqual({
      fechaDeFin: '2026-12-15',
      causaDeFin: 'despido_justificado',
      confirmoSinInamovilidad: true,
    });
  });

  it('con renuncia o mutuo acuerdo manda la casilla del escrito firmado y no deja enviar sin marcarla', () => {
    for (const causaDeFin of ['renuncia', 'mutuo_acuerdo'] as const) {
      const sinEscrito = { ...terminacionAbierta(), causaDeFin, confirmoSinInamovilidad: true };
      expect(terminacionLista(sinEscrito)).toBe(false);
      expect(datosDeTerminacion(sinEscrito).constaPorEscrito).toBe(false);
      const conEscrito = { ...sinEscrito, constaPorEscrito: true };
      expect(terminacionLista(conEscrito)).toBe(true);
      expect(datosDeTerminacion(conEscrito).constaPorEscrito).toBe(true);
    }
  });

  it('con otra causa no pide ni manda la casilla del escrito, aunque haya quedado marcada de antes', () => {
    const edicion = {
      ...terminacionAbierta(),
      causaDeFin: 'despido_injustificado' as const,
      confirmoSinInamovilidad: true,
      constaPorEscrito: true,
    };
    expect(terminacionLista(edicion)).toBe(true);
    expect(datosDeTerminacion(edicion)).not.toHaveProperty('constaPorEscrito');
  });

  it('sin la casilla de inamovilidad no se puede terminar, con la causa que sea', () => {
    expect(terminacionLista({ ...terminacionAbierta(), causaDeFin: 'despido_injustificado' })).toBe(false);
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
