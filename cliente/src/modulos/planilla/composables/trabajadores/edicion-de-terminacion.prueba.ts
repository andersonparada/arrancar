import { describe, expect, it } from 'vitest';
import {
  datosDeTerminacion,
  pideConstanciaDeRenuncia,
  TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD,
  TEXTO_DE_LA_CASILLA_DE_RENUNCIA,
  terminacionAbierta,
  terminacionCerrada,
} from './edicion-de-terminacion';

describe('terminar la relación desde la ficha', () => {
  it('la ventana se abre con la casilla de inamovilidad sin marcar', () => {
    expect(terminacionAbierta()).toEqual({
      abierta: true,
      fechaDeFin: '',
      causaDeFin: null,
      confirmoSinInamovilidad: false,
      confirmoRenunciaEscritaYVoluntaria: false,
      ratificadaEn: '',
      actaDeRatificacion: '',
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

  it('la casilla general es la misma para todas las terminaciones y no obliga a negar una protección', () => {
    for (const cita of [
      'embarazo',
      'lactancia',
      'afiliación o directiva sindical',
      'conflicto colectivo',
      'autorización escrita del juzgado',
    ]) {
      expect(TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD).toContain(cita);
    }
    expect(TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD).not.toContain('no está embarazada');
  });

  it('la casilla de renuncia pide el documento firmado, libre y conservado', () => {
    expect(TEXTO_DE_LA_CASILLA_DE_RENUNCIA).toContain('firmada por la persona trabajadora');
    expect(TEXTO_DE_LA_CASILLA_DE_RENUNCIA).toContain('la empresa conserva el documento');
  });

  it('la ratificación viaja solo en renuncia y mutuo acuerdo, y solo si se anotó', () => {
    const base = {
      ...terminacionAbierta(),
      fechaDeFin: '2026-12-15',
      ratificadaEn: '2026-12-16',
      actaDeRatificacion: ' IGT-9 ',
    };

    expect(datosDeTerminacion({ ...base, causaDeFin: 'renuncia' }).ratificacion).toEqual({
      fecha: '2026-12-16',
      acta: 'IGT-9',
    });
    expect(datosDeTerminacion({ ...base, causaDeFin: 'despido_justificado' }).ratificacion).toBeUndefined();
    expect(
      datosDeTerminacion({ ...base, causaDeFin: 'mutuo_acuerdo', ratificadaEn: '', actaDeRatificacion: '' })
        .ratificacion,
    ).toBeUndefined();
  });
});
