import { describe, expect, it } from 'vitest';
import type { EventoParaRegla } from '../plan-de-hecho.js';
import { ReglaDeCompensacionAnulada, ReglaDeCompensacionRegistrada } from './compensaciones.js';

const DATOS = {
  ...{ empresaId: 'e', compensacionId: 'c', numero: '7/2027', clienteId: 'k', proveedorId: 'p' },
  ...{ fecha: '2027-03-10', montoCentavos: 1_183_000 },
};

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  ...{ id: 'ev', nombre, version: 1, datos, ocurridoEn: new Date('2027-03-10T12:00:00Z') },
});

const registrar = (porCobrar: object[]) =>
  new ReglaDeCompensacionRegistrada().planear(
    evento('cuentas-por-cobrar.compensacion_registrada', { ...DATOS, porCobrar }),
  );

describe('la partida de una compensación', () => {
  it('es Debe Proveedores y Haber Clientes, en su fecha', () => {
    const plan = registrar([{ cargoId: 'a', fecha: '2027-03-10', montoCentavos: 1_183_000 }]);
    expect(plan).toMatchObject({ tipo: 'partida', partida: { fechaDelHecho: '2027-03-10' } });
    expect(plan.tipo === 'partida' && plan.partida.lineas).toMatchObject([
      { rol: 'proveedores', proveedorId: 'p', debe: 1_183_000, haber: 0 },
      { rol: 'clientes', clienteId: 'k', debe: 0, haber: 1_183_000 },
      { rol: 'anticipos_de_clientes', haber: 0 },
    ]);
  });

  it('lo que cuenta después en un cargo pasa por Anticipos hasta ese día', () => {
    const plan = registrar([
      { cargoId: 'a', fecha: '2027-03-10', montoCentavos: 1_000_000 },
      { cargoId: 'b', fecha: '2027-03-15', montoCentavos: 183_000 },
    ]);
    expect(plan).toMatchObject({
      tipo: 'partidas',
      partidas: [
        { lineas: [{ debe: 1_183_000 }, { haber: 1_000_000 }, { haber: 183_000 }] },
        { fechaDelHecho: '2027-03-15', accesoria: true },
      ],
    });
  });

  it('anularla reversa con la fecha de la anulación', () => {
    const plan = new ReglaDeCompensacionAnulada().planear(
      evento('cuentas-por-cobrar.compensacion_anulada', { ...DATOS, fechaDeAnulacion: '2027-04-02' }),
    );
    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { fechaDelHecho: '2027-04-02', cancelacion: { forma: 'reversar' } },
    });
  });
});
