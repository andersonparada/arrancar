import { avisosDeIrtra } from './avisos-patronales.js';
import { describe, expect, it } from 'vitest';
import { avisosDeInscripcion } from './avisos-patronales.js';
import {
  DATOS_PATRONALES_POR_OMISION,
  DatosPatronalesInvalidos,
  validarDatosPatronales,
  type DatosPatronales,
} from './datos-patronales.js';

const datos = (cambios: Partial<DatosPatronales> = {}): DatosPatronales => ({
  ...DATOS_PATRONALES_POR_OMISION,
  ...cambios,
});

const inscrita = {
  estadoDeInscripcion: 'inscrita' as const,
  numeroPatronal: '123456',
  fechaDeInscripcion: '2024-03-01',
};

describe('datos patronales', () => {
  it('sin registrar, la empresa no está inscrita, paga IRTRA e INTECAP y es no agrícola', () => {
    expect(DATOS_PATRONALES_POR_OMISION).toMatchObject({
      estadoDeInscripcion: 'no_inscrita',
      aplicaIrtra: true,
      aplicaIntecap: true,
      actividadPredeterminada: 'no_agricola',
    });
    expect(validarDatosPatronales(datos())).toEqual(datos());
  });

  it('una empresa inscrita lleva su número patronal y la fecha de inscripción', () => {
    expect(validarDatosPatronales(datos(inscrita))).toMatchObject(inscrita);
    expect(() => validarDatosPatronales(datos({ ...inscrita, numeroPatronal: null }))).toThrow(
      DatosPatronalesInvalidos,
    );
    expect(() => validarDatosPatronales(datos({ ...inscrita, fechaDeInscripcion: null }))).toThrow(
      DatosPatronalesInvalidos,
    );
  });

  it('el número patronal lleva solo dígitos, hasta 12', () => {
    expect(() => validarDatosPatronales(datos({ ...inscrita, numeroPatronal: '12-34' }))).toThrow(
      DatosPatronalesInvalidos,
    );
    expect(() => validarDatosPatronales(datos({ ...inscrita, numeroPatronal: '1'.repeat(13) }))).toThrow(
      DatosPatronalesInvalidos,
    );
  });

  it('en trámite lleva la fecha en que se inició; no inscrita no la lleva', () => {
    const enTramite = { estadoDeInscripcion: 'en_tramite' as const, fechaDeTramite: '2026-11-20' };

    expect(validarDatosPatronales(datos(enTramite)).fechaDeTramite).toBe('2026-11-20');
    expect(() => validarDatosPatronales(datos({ estadoDeInscripcion: 'en_tramite' }))).toThrow(
      DatosPatronalesInvalidos,
    );
    expect(() => validarDatosPatronales(datos({ fechaDeTramite: '2026-11-20' }))).toThrow(DatosPatronalesInvalidos);
  });

  it('rechaza fechas que no existen', () => {
    expect(() =>
      validarDatosPatronales(datos({ estadoDeInscripcion: 'en_tramite', fechaDeTramite: '2026-02-30' })),
    ).toThrow(DatosPatronalesInvalidos);
  });

  it('sin INTECAP pide el motivo (10 a 300) y con INTECAP no lo guarda', () => {
    expect(() => validarDatosPatronales(datos({ aplicaIntecap: false }))).toThrow(DatosPatronalesInvalidos);
    expect(() => validarDatosPatronales(datos({ aplicaIntecap: false, motivoSinIntecap: 'corto' }))).toThrow(
      DatosPatronalesInvalidos,
    );
    expect(
      validarDatosPatronales(datos({ aplicaIntecap: false, motivoSinIntecap: ' Exenta por ser micro empresa ' }))
        .motivoSinIntecap,
    ).toBe('Exenta por ser micro empresa');
    expect(
      validarDatosPatronales(datos({ aplicaIntecap: true, motivoSinIntecap: 'Un motivo que sobra aquí' }))
        .motivoSinIntecap,
    ).toBeNull();
  });

  it('sin IRTRA pide el motivo (10 a 300) y con IRTRA no lo guarda', () => {
    const sinIrtra = (motivoSinIrtra: string | null) =>
      validarDatosPatronales(datos({ aplicaIrtra: false, motivoSinIrtra }));

    expect(() => sinIrtra(null)).toThrow('no paga IRTRA');
    expect(() => sinIrtra('corto')).toThrow(DatosPatronalesInvalidos);
    expect(() => sinIrtra('x'.repeat(301))).toThrow(DatosPatronalesInvalidos);
    expect(sinIrtra(' Actividad agrícola, no afecta ').motivoSinIrtra).toBe('Actividad agrícola, no afecta');
    expect(validarDatosPatronales(datos({ motivoSinIrtra: 'Un motivo que sobra aquí' })).motivoSinIrtra).toBeNull();
  });

  it('avisa del IRTRA solo a la actividad agrícola con la casilla encendida', () => {
    const codigos = (cambios: Parameters<typeof datos>[0]) => avisosDeIrtra(datos(cambios)).map(({ codigo }) => codigo);

    expect(codigos({ actividadPredeterminada: 'agricola' })).toEqual(['actividad_agricola_con_irtra']);
    expect(codigos({ actividadPredeterminada: 'agricola', aplicaIrtra: false })).toEqual([]);
    expect(codigos({ actividadPredeterminada: 'no_agricola' })).toEqual([]);
    expect(codigos({ actividadPredeterminada: 'exportadora_maquila' })).toEqual([]);
  });

  it('rechaza una actividad o un estado que no existe', () => {
    expect(() => validarDatosPatronales(datos({ actividadPredeterminada: 'minera' as never }))).toThrow(
      DatosPatronalesInvalidos,
    );
    expect(() => validarDatosPatronales(datos({ estadoDeInscripcion: 'otro' as never }))).toThrow(
      DatosPatronalesInvalidos,
    );
  });
});

describe('avisos de la inscripción', () => {
  it('una empresa no inscrita recibe el aviso de contingencia de C4', () => {
    const [aviso] = avisosDeInscripcion('no_inscrita');

    expect(aviso!.codigo).toBe('empresa_no_inscrita_en_igss');
    expect(aviso!.mensaje).toContain('Acuerdo Gubernativo 9-2023');
  });

  it('en trámite recibe el aviso de que debe registrar su número patronal', () => {
    expect(avisosDeInscripcion('en_tramite').map(({ codigo }) => codigo)).toEqual(['inscripcion_en_tramite']);
  });

  it('una empresa inscrita no recibe avisos', () => {
    expect(avisosDeInscripcion('inscrita')).toEqual([]);
  });
});
