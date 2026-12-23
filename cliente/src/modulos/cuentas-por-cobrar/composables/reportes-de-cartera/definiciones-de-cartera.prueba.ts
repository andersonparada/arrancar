import { describe, expect, it } from 'vitest';
import {
  consultaDeCartera,
  DEFINICIONES_DE_CARTERA,
  definicionDeCartera,
  erroresDeCartera,
  filtrosInicialesDeCartera,
} from './definiciones-de-cartera';
import { opcionesDeClientesDelReporte, OPCIONES_DE_FORMA_DEL_REPORTE } from './opciones-de-cartera';

const hoy = new Date(2026, 11, 22);
const de = (clave: string) => definicionDeCartera(clave)!;

describe('filtros de los reportes de cartera', () => {
  it('hay ocho reportes, cada uno con su dirección', () => {
    expect(new Set(DEFINICIONES_DE_CARTERA.map(({ clave }) => clave)).size).toBe(8);
    expect(definicionDeCartera('otro')).toBeUndefined();
  });

  it('empieza con el corte de hoy y el período del mes', () => {
    const filtros = filtrosInicialesDeCartera(hoy);
    expect(filtros).toMatchObject({ corte: '2026-12-22', desde: '2026-12-01', hasta: '2026-12-22', dias: '30' });
  });

  it('manda solo los campos del reporte y no los que quedaron en «todos»', () => {
    const filtros = { ...filtrosInicialesDeCartera(hoy), medio: 'cheque' };
    expect(consultaDeCartera(de('antiguedad'), filtros)).toEqual({
      corte: '2026-12-22',
      clase: 'todas',
      por: 'vencimiento',
    });
    expect(consultaDeCartera(de('estado-de-cuenta'), { ...filtros, clienteId: 'c1' })).toEqual({
      desde: '2026-12-01',
      hasta: '2026-12-22',
      clienteId: 'c1',
      clase: 'todas',
    });
  });

  it('el reporte de anticipos solo manda su casilla si se marcó', () => {
    const filtros = filtrosInicialesDeCartera(hoy);
    const anticipos = de('anticipos-de-servicio-vencidos');
    expect(consultaDeCartera(anticipos, filtros)).toEqual({});
    expect(consultaDeCartera(anticipos, { ...filtros, incluirSinVencer: true })).toEqual({ incluirSinVencer: true });
    expect(erroresDeCartera(anticipos, filtros)).toEqual({});
  });

  it('el estado de cuenta pide cliente; el período y los días se revisan', () => {
    const filtros = filtrosInicialesDeCartera(hoy);
    expect(erroresDeCartera(de('estado-de-cuenta'), filtros).clienteId).toMatch(/Elija el cliente/);
    expect(erroresDeCartera(de('antiguedad'), filtros)).toEqual({});
    expect(erroresDeCartera(de('castigos'), { ...filtros, desde: '2027-01-01' }).desde).toBeTruthy();
    expect(erroresDeCartera(de('documentos-por-vencer'), { ...filtros, dias: '400' }).dias).toMatch(/365/);
  });

  it('los selectores van por nombre y marcan al cliente inactivo', () => {
    const opciones = opcionesDeClientesDelReporte(
      [
        { id: '2', nombre: 'Zoila', activo: true },
        { id: '1', nombre: 'Ana', activo: false },
      ],
      false,
    );
    expect(opciones.map(({ texto }) => texto)).toEqual(['Todos los clientes', 'Ana (inactivo)', 'Zoila']);
    expect(OPCIONES_DE_FORMA_DEL_REPORTE.map(({ valor }) => valor)).not.toContain('saldo_inicial');
  });
});
