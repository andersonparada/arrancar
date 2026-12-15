import { describe, expect, it } from 'vitest';
import type { Condicion, Relacion } from '../../servicios/trabajadores.api';
import {
  antiguedadAbierta,
  datosDeAntiguedad,
  datosDePapeles,
  papelDeLaCondicion,
  papelDeLaRelacion,
} from './edicion-de-contrato';

const relacion = (datos: Partial<Relacion>): Relacion =>
  ({
    id: 'R1',
    antiguedadDesde: '2026-01-10',
    contratoEscrito: true,
    fechaDeEnvioADgt: null,
    constanciaVerbalEntregadaEn: null,
    ...datos,
  }) as Relacion;

describe('edición del contrato en la ficha', () => {
  it('la antigüedad se abre con la fecha propuesta y manda el motivo sin espacios sobrantes', () => {
    const abierta = antiguedadAbierta(relacion({}));
    expect(abierta).toMatchObject({ abierta: true, relacionId: 'R1', antiguedadDesde: '2026-01-10', motivo: '' });
    expect(
      datosDeAntiguedad({ ...abierta, antiguedadDesde: '2024-05-01', motivo: '  Sustitución patronal  ' }),
    ).toEqual({
      antiguedadDesde: '2024-05-01',
      motivo: 'Sustitución patronal',
    });
  });

  it('un contrato escrito anota el envío a la DGT y deja vacía la constancia', () => {
    const papel = papelDeLaRelacion(relacion({ fechaDeEnvioADgt: '2026-01-20' }));
    expect(papel).toMatchObject({ clase: 'envio', id: 'R1', fecha: '2026-01-20' });
    expect(datosDePapeles({ ...papel, fecha: '2026-01-22' })).toEqual({
      fechaDeEnvioADgt: '2026-01-22',
      constanciaVerbalEntregadaEn: null,
    });
  });

  it('un contrato verbal anota la constancia y deja vacío el envío; sin fecha se borra', () => {
    const papel = papelDeLaRelacion(relacion({ contratoEscrito: false }));
    expect(papel.clase).toBe('constancia');
    expect(datosDePapeles({ ...papel, fecha: '2026-01-12' })).toEqual({
      fechaDeEnvioADgt: null,
      constanciaVerbalEntregadaEn: '2026-01-12',
    });
    expect(datosDePapeles({ ...papel, fecha: '' }).constanciaVerbalEntregadaEn).toBeNull();
  });

  it('el envío de una condición toma el id de la condición y su fecha', () => {
    const condicion = { id: 'C9', fechaDeEnvioADgt: '2026-03-01' } as Condicion;
    expect(papelDeLaCondicion(condicion)).toMatchObject({ clase: 'condicion', id: 'C9', fecha: '2026-03-01' });
    expect(datosDePapeles(papelDeLaCondicion(condicion)).fechaDeEnvioADgt).toBe('2026-03-01');
  });
});
