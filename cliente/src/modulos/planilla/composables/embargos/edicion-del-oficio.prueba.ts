import { describe, expect, it } from 'vitest';
import { atrasosPorSeparar, datosDelOficio, oficioDe, oficioVacio } from './edicion-del-oficio';
import { erroresDelOficio, type OrdenQueSeRevisa } from './errores-del-oficio';

const comun = (cambios: Partial<OrdenQueSeRevisa> = {}): OrdenQueSeRevisa => ({
  ...oficioVacio(),
  fechaDeNotificacion: '2026-10-05',
  expediente: 'E-1',
  alimentosAtrasadosDesde: '',
  oficioNumero: 'O-15',
  oficioFecha: '2026-10-01',
  recibidaPor: 'Ana Pérez, oficina',
  entregaOrdenada: 'al_beneficiario',
  ...cambios,
});

const alimentos = (cambios: Partial<OrdenQueSeRevisa> = {}) =>
  comun({ inicioSegunElOficio: 'no_lo_dice', traeAtrasos: 'no_los_ordena', alcanzaLoRetenido: 'no', ...cambios });

describe('erroresDelOficio', () => {
  it('un oficio completo no tiene errores, común o de alimentos', () => {
    expect(erroresDelOficio(comun(), false)).toEqual({});
    expect(erroresDelOficio(alimentos(), true)).toEqual({});
  });

  it('pide número o «sin número», fecha, quién recibió y a quién entregar', () => {
    const errores = erroresDelOficio({ ...comun(), ...oficioVacio() }, false);
    expect(Object.keys(errores).sort()).toEqual(['entregaOrdenada', 'oficioFecha', 'oficioNumero', 'recibidaPor']);
    expect(erroresDelOficio(comun({ oficioNumero: '', oficioSinNumero: true }), false)).toEqual({});
  });

  it('la hora lleva de dónde sale y el oficio no es posterior a la recepción', () => {
    expect(erroresDelOficio(comun({ recibidaALas: '25:00' }), false).recibidaALas).toBeDefined();
    expect(erroresDelOficio(comun({ recibidaALas: '14:30' }), false).origenDeLaHora).toBeDefined();
    expect(erroresDelOficio(comun({ oficioFecha: '2026-10-06' }), false).oficioFecha).toContain('posterior');
  });

  it('a una cuenta pide titular y cuenta', () => {
    const errores = erroresDelOficio(comun({ entregaOrdenada: 'a_una_cuenta' }), false);
    expect(Object.keys(errores).sort()).toEqual(['cuentaDeEntrega', 'receptorOrdenado']);
  });

  it('alimentos sin atrasos no pide desde cuándo; con atrasos, sí, y un monto válido', () => {
    expect(erroresDelOficio(alimentos({ traeAtrasos: 'si', montoDeAtrasos: '0' }), true)).toEqual({
      alimentosAtrasadosDesde: expect.any(String),
      montoDeAtrasos: expect.any(String),
    });
    expect(erroresDelOficio(comun(), true)).toHaveProperty('alcanzaLoRetenido');
    expect(erroresDelOficio(alimentos({ inicioSegunElOficio: 'fecha' }), true)).toHaveProperty('rigeDesde');
  });

  it('cuando el servidor pregunta qué trae el oficio, hay que contestar', () => {
    expect(erroresDelOficio(comun({ expedientePreguntado: 'E-1', expediente: 'E-1' }), false)).toHaveProperty(
      'queTraeElOficio',
    );
  });
});

describe('datosDelOficio', () => {
  it('al beneficiario no manda texto; un común no lleva nada de alimentos', () => {
    const datos = datosDelOficio(alimentos({ receptorOrdenado: 'No va', cuentaDeEntrega: 'no' }), false);
    expect(datos).toMatchObject({
      receptorOrdenado: null,
      cuentaDeEntrega: null,
      inicioSegunElOficio: null,
      traeAtrasos: null,
      alcanzaLoRetenido: null,
    });
  });

  it('sin número no manda número; sin hora, tampoco su origen; el monto va sin miles', () => {
    const datos = datosDelOficio(
      alimentos({ oficioSinNumero: true, origenDeLaHora: 'sello', traeAtrasos: 'si', montoDeAtrasos: '1,500.00' }),
      true,
    );
    expect(datos).toMatchObject({ oficioNumero: null, origenDeLaHora: null, montoDeAtrasos: '1500.00' });
  });

  it('una orden guardada vuelve a la ventana y una sin datos llega vacía', () => {
    const guardada = { ...datosDelOficio(comun({ recibidaALas: '14:30:00' }), false), referencia: 'EMB-1' };
    expect(oficioDe({ ...guardada, porCompletar: false }).recibidaALas).toBe('14:30');
    expect(oficioDe(null)).toEqual(oficioVacio());
  });
});

describe('atrasosPorSeparar', () => {
  it('avisa solo con más de seis meses antes de recibir la orden', () => {
    expect(atrasosPorSeparar('2026-04-04', '2026-10-05')).toBe(true);
    expect(atrasosPorSeparar('2026-04-05', '2026-10-05')).toBe(false);
    expect(atrasosPorSeparar('', '2026-10-05')).toBe(false);
  });
});

describe('la pregunta de qué trae el oficio', () => {
  it('se va al cambiar el expediente y no se manda la respuesta', () => {
    const otro = comun({ expedientePreguntado: 'E-1', expediente: 'E-2', queTraeElOficio: 'otra_parte' });
    expect(erroresDelOficio({ ...otro, queTraeElOficio: null }, false)).toEqual({});
    expect(datosDelOficio(otro, false).queTraeElOficio).toBeNull();
    expect(datosDelOficio({ ...otro, expediente: 'E-1' }, false).queTraeElOficio).toBe('otra_parte');
  });
});
