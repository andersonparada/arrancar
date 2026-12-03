import { beforeEach, describe, expect, it } from 'vitest';
import { ParametrosDeUsoInvalidos } from '../../../dominio/errores-de-depreciacion.js';
import { armarUso, operador, uso, type EscenarioDeUso } from '../../../pruebas/escenario-de-uso.soporte.js';

let e: EscenarioDeUso;

beforeEach(() => {
  e = armarUso();
});

describe('los avisos de poner en uso y quitar de uso a Contabilidad', () => {
  it('poner en uso publica activo_puesto_en_uso con la fecha de uso y la suma de los costos vigentes', async () => {
    const activo = await e.activoConCosto(await e.claseDe('maquinaria_y_vehiculos', '20.00'), '250000.00');
    await e.agregarCosto(activo, '5000.00');

    await e.poner(activo);

    expect(e.publicador.nombres()).toEqual(['activos-fijos.activo_puesto_en_uso']);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({
      activoId: activo.id.valor,
      claseId: activo.instantanea().claseId,
      incisoFiscal: 'maquinaria_y_vehiculos',
      fecha: '2027-03-10',
      periodo: '2027-03-01',
      costoCentavos: 25_500_000,
    });
  });

  it('un rechazo al poner en uso no publica nada', async () => {
    const activo = await e.activoConCosto(await e.claseDe('maquinaria_y_vehiculos', '20.00'), '1000.00');

    await expect(e.poner(activo, uso({ porcentajeFiscal: '25.00' }))).rejects.toBeInstanceOf(ParametrosDeUsoInvalidos);

    expect(e.publicador.publicados).toEqual([]);
  });

  it('quitar de uso publica activo_devuelto_a_construccion con la fecha de hoy', async () => {
    const activo = await e.activoConCosto(await e.claseDe('maquinaria_y_vehiculos', '20.00'), '1000.00');
    await e.poner(activo);
    e.publicador.publicados.length = 0;

    await e.quitarDeUso.ejecutar(operador, activo.id.valor);

    expect(e.publicador.nombres()).toEqual(['activos-fijos.activo_devuelto_a_construccion']);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({
      activoId: activo.id.valor,
      incisoFiscal: 'maquinaria_y_vehiculos',
      fecha: '2027-06-15',
      periodo: '2027-06-01',
    });
  });
});
