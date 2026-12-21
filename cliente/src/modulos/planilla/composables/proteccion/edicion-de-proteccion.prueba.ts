import { describe, expect, it } from 'vitest';
import {
  conFinDeLactanciaPropuesto,
  correccionDeProteccion,
  datosDeProteccion,
  finDeLactanciaPropuesto,
  proteccionNueva,
  proteccionParaCorregir,
  sumarMeses,
} from './edicion-de-proteccion';

const registro = {
  id: 'p1',
  trabajadorId: 't1',
  relacionId: 'r1',
  fechaDeAviso: '2026-03-01',
  fechaDeCertificacion: null,
  fechaProbableDeParto: '2026-09-01',
  fechaRealDeParto: null,
  fechaFinDeLactancia: null,
  fechaFinDeProteccion: null,
  protegidaHasta: null,
  autorizacion: null,
  anuladaEn: null,
};

const LEY = { descansoPostnatalDias: 54, mesesDeLaLey: 10, mesesPropuestos: 10 };

describe('sumar meses', () => {
  it('cae en el último día cuando el día no existe', () => {
    expect(sumarMeses('2026-08-31', 10)).toBe('2027-06-30');
    expect(sumarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(sumarMeses('2023-10-15', 3)).toBe('2024-01-15');
  });
});

describe('fin de la lactancia propuesto', () => {
  it('se propone desde el regreso a las labores: parto real, 54 días de descanso y los meses del servidor', () => {
    expect(finDeLactanciaPropuesto('2026-09-10', LEY)).toBe('2027-09-03');
    expect(finDeLactanciaPropuesto('2026-09-10', { ...LEY, mesesPropuestos: 12 })).toBe('2027-11-03');
  });

  it('sin parto completo o sin cifra no se propone nada', () => {
    expect(finDeLactanciaPropuesto('2026-09', LEY)).toBeNull();
    expect(finDeLactanciaPropuesto('2026-09-10', null)).toBeNull();
    expect(finDeLactanciaPropuesto('2026-09-10', { ...LEY, mesesPropuestos: 0 })).toBeNull();
  });

  it('llena el campo vacío y sigue al parto mientras la persona no lo cambie', () => {
    const conParto = conFinDeLactanciaPropuesto({ ...proteccionNueva(), fechaRealDeParto: '2026-09-10' }, LEY);
    expect(conParto.fechaFinDeLactancia).toBe('2027-09-03');
    const corregido = conFinDeLactanciaPropuesto({ ...conParto, fechaRealDeParto: '2026-09-12' }, LEY);
    expect(corregido.fechaFinDeLactancia).toBe('2027-09-05');
  });

  it('no pisa una fecha que la persona escribió', () => {
    const propia = { ...proteccionNueva(), fechaRealDeParto: '2026-09-10', fechaFinDeLactancia: '2027-01-01' };
    expect(conFinDeLactanciaPropuesto(propia, LEY).fechaFinDeLactancia).toBe('2027-01-01');
  });

  it('si se borra el parto, se quita la propuesta', () => {
    const conParto = conFinDeLactanciaPropuesto({ ...proteccionNueva(), fechaRealDeParto: '2026-09-10' }, LEY);
    expect(conFinDeLactanciaPropuesto({ ...conParto, fechaRealDeParto: '' }, LEY).fechaFinDeLactancia).toBe('');
  });
});

describe('lo que viaja al servidor', () => {
  it('las fechas vacías van como null y solo hay fechas', () => {
    const datos = datosDeProteccion({ ...proteccionNueva(), fechaDeAviso: '2026-03-01' });
    expect(datos).toEqual({
      fechaDeAviso: '2026-03-01',
      fechaDeCertificacion: null,
      fechaProbableDeParto: null,
      fechaRealDeParto: null,
      fechaFinDeLactancia: null,
    });
  });

  it('al corregir parte del registro y manda el motivo sin espacios sobrantes', () => {
    const edicion = { ...proteccionParaCorregir(registro), motivo: '  Se anotó mal el aviso  ' };
    expect(edicion.id).toBe('p1');
    expect(correccionDeProteccion(edicion)).toMatchObject({
      fechaDeAviso: '2026-03-01',
      fechaProbableDeParto: '2026-09-01',
      motivo: 'Se anotó mal el aviso',
    });
  });
});
