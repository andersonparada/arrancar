import { describe, expect, it } from 'vitest';
import type { DatosPatronales } from '../../servicios/datos-patronales.api';
import {
  camposDeInscripcion,
  confirmacionDeLaInscripcion,
  datosPatronales,
  edicionDe,
  edicionVacia,
} from './edicion-de-datos-patronales';

const inscrita: DatosPatronales = {
  estadoDeInscripcion: 'inscrita',
  fechaDeTramite: null,
  numeroPatronal: '123456',
  fechaDeInscripcion: '2025-03-01',
  aplicaIrtra: true,
  motivoSinIrtra: null,
  aplicaIntecap: true,
  motivoSinIntecap: null,
  actividadPredeterminada: 'agricola',
  libroDeSalariosAutorizacion: 'MINTRAB-77',
};

describe('datos patronales', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosPatronales(edicionDe(inscrita))).toEqual(inscrita);
  });

  it('una empresa sin datos empieza como no inscrita, con IRTRA e INTECAP', () => {
    expect(edicionVacia()).toMatchObject({
      estadoDeInscripcion: 'no_inscrita',
      aplicaIrtra: true,
      aplicaIntecap: true,
    });
  });

  it('pide solo lo que corresponde al estado de la inscripción', () => {
    expect(camposDeInscripcion('no_inscrita')).toEqual({
      fechaDeTramite: false,
      numeroPatronal: false,
      fechaDeInscripcion: false,
    });
    expect(camposDeInscripcion('en_tramite')).toMatchObject({ fechaDeTramite: true, fechaDeInscripcion: false });
    expect(camposDeInscripcion('inscrita')).toMatchObject({ numeroPatronal: true, fechaDeInscripcion: true });
  });

  it('al pasar a no inscrita no manda el número ni las fechas que quedaron escritas', () => {
    const edicion = { ...edicionDe(inscrita), estadoDeInscripcion: 'no_inscrita' as const };
    expect(datosPatronales(edicion)).toMatchObject({
      numeroPatronal: null,
      fechaDeInscripcion: null,
      fechaDeTramite: null,
    });
  });

  it('el motivo sin IRTRA solo se manda si la empresa no lo paga', () => {
    const conMotivo = { ...edicionDe(inscrita), motivoSinIrtra: 'Actividad no afecta al impuesto' };
    expect(datosPatronales(conMotivo).motivoSinIrtra).toBeNull();
    expect(datosPatronales({ ...conMotivo, aplicaIrtra: false }).motivoSinIrtra).toBe(
      'Actividad no afecta al impuesto',
    );
  });

  it('el motivo sin INTECAP solo se manda si la empresa no lo paga', () => {
    const conMotivo = { ...edicionDe(inscrita), motivoSinIntecap: 'Exención agrícola vigente' };
    expect(datosPatronales(conMotivo).motivoSinIntecap).toBeNull();
    expect(datosPatronales({ ...conMotivo, aplicaIntecap: false }).motivoSinIntecap).toBe('Exención agrícola vigente');
  });
});

describe('confirmación del cambio de inscripción', () => {
  it('avisa al dejar de estar inscrita o en trámite', () => {
    expect(confirmacionDeLaInscripcion('inscrita', 'no_inscrita')).toContain('no calcula ni retiene el IGSS');
    expect(confirmacionDeLaInscripcion('en_tramite', 'no_inscrita')).not.toBeNull();
  });

  it('no pregunta la primera vez ni si no cambia a no inscrita', () => {
    expect(confirmacionDeLaInscripcion(null, 'no_inscrita')).toBeNull();
    expect(confirmacionDeLaInscripcion('no_inscrita', 'no_inscrita')).toBeNull();
    expect(confirmacionDeLaInscripcion('no_inscrita', 'inscrita')).toBeNull();
  });
});
