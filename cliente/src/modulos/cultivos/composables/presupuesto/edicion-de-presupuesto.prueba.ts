import { describe, expect, it } from 'vitest';
import type { RenglonDePresupuesto } from '../../servicios/presupuesto.api';
import {
  aCentavos,
  datosDeRenglon,
  deCentavos,
  edicionDeRenglon,
  montoSeCalcula,
  montoVistaPrevia,
  nombreDelMes,
  renglonDePresupuestoNuevo,
  elegirTipoDeLabor,
  rubroDelTipoDeLabor,
  tablaDePresupuesto,
} from './edicion-de-presupuesto';

const renglon = (cambios: Partial<RenglonDePresupuesto>): RenglonDePresupuesto => ({
  id: 'r1',
  cicloId: 'c1',
  rubroId: 'rubro-1',
  rubroNombre: 'Siembra',
  tipoDeLaborId: null,
  tipoDeLaborNombre: null,
  articuloId: null,
  articuloNombre: null,
  concepto: 'Semilla',
  mes: '2027-03-01',
  cantidad: null,
  unidad: null,
  costoUnitario: null,
  monto: '100.00',
  ...cambios,
});

describe('dinero en centavos', () => {
  it('convierte de texto a centavos y de vuelta sin coma flotante', () => {
    expect(aCentavos('1250.50')).toBe(125050);
    expect(aCentavos('0.5')).toBe(50);
    expect(deCentavos(125050)).toBe('1250.50');
    expect(deCentavos(5)).toBe('0.05');
    expect(deCentavos(-250)).toBe('-2.50');
  });

  it('muestra cantidad por costo unitario redondeado a centavos', () => {
    expect(montoVistaPrevia('12.5', '3.333333')).toBe('41.67');
    expect(montoVistaPrevia('2', '0.005')).toBe('0.01');
    expect(montoVistaPrevia('', '3')).toBeNull();
    expect(montoVistaPrevia('abc', '3')).toBeNull();
  });
});

describe('renglón del presupuesto', () => {
  it('un renglón abierto para editar se manda igual si no se cambia nada', () => {
    const guardado = renglon({ concepto: 'Jornales', monto: '350.00' });
    expect(datosDeRenglon(edicionDeRenglon(guardado))).toMatchObject({
      rubroId: 'rubro-1',
      concepto: 'Jornales',
      mes: '2027-03-01',
      monto: '350.00',
      cantidad: null,
    });
  });

  it('con cantidad y costo unitario no manda el monto: lo calcula el servidor', () => {
    const edicion = { ...renglonDePresupuestoNuevo('2027-05'), cantidad: '10', costoUnitario: '2.50', monto: '999' };
    expect(montoSeCalcula(edicion)).toBe(true);
    expect(datosDeRenglon(edicion)).toMatchObject({ monto: null, cantidad: '10', costoUnitario: '2.50' });
  });

  it('un renglón sin mes ni monto manda vacío lo que falta para que el servidor lo señale', () => {
    expect(datosDeRenglon(renglonDePresupuestoNuevo())).toMatchObject({ mes: '', monto: null, rubroId: '' });
  });

  it('al elegir un tipo de labor toma su rubro; sin tipo conserva el que había', () => {
    const tipos = [{ id: 't1', rubroId: 'rubro-9' }] as never;
    expect(rubroDelTipoDeLabor('t1', tipos, 'rubro-1')).toBe('rubro-9');
    expect(rubroDelTipoDeLabor(null, tipos, 'rubro-1')).toBe('rubro-1');
  });

  it('elegir una labor cambia el rubro y la labor sin tocar lo demás; abrir un renglón no pasa por aquí', () => {
    const tipos = [{ id: 't1', rubroId: 'rubro-9' }] as never;
    const abierto = edicionDeRenglon(renglon({ tipoDeLaborId: 't1', rubroId: 'rubro-1', concepto: 'Abono' }));

    expect(abierto.rubroId).toBe('rubro-1');
    const elegido = elegirTipoDeLabor(abierto, 't1', tipos);
    expect(elegido).toMatchObject({ tipoDeLaborId: 't1', rubroId: 'rubro-9', concepto: 'Abono' });
    expect(elegirTipoDeLabor(abierto, null, tipos)).toMatchObject({ tipoDeLaborId: null, rubroId: 'rubro-1' });
  });
});

describe('tabla rubro por mes', () => {
  it('suma por rubro y por mes, con los meses en orden y los rubros por nombre', () => {
    const tabla = tablaDePresupuesto([
      renglon({ id: 'a', monto: '100.10', mes: '2027-04-01' }),
      renglon({ id: 'b', monto: '50.00', mes: '2027-03-01' }),
      renglon({ id: 'c', rubroId: 'rubro-0', rubroNombre: 'Cosecha', monto: '20.00', mes: '2027-04-01' }),
    ]);
    expect(tabla.meses).toEqual(['2027-03', '2027-04']);
    expect(tabla.filas.map((fila) => fila.rubroNombre)).toEqual(['Cosecha', 'Siembra']);
    expect(tabla.filas[1]?.porMes).toEqual({ '2027-04': 10010, '2027-03': 5000 });
    expect(tabla.totalPorMes['2027-04']).toBe(12010);
    expect(tabla.total).toBe(17010);
  });

  it('sin renglones no hay meses ni total', () => {
    expect(tablaDePresupuesto([])).toEqual({ meses: [], filas: [], totalPorMes: {}, total: 0 });
  });
});

describe('nombre del mes', () => {
  it('escribe el mes en español con su año, venga como mes o como fecha', () => {
    expect(nombreDelMes('2027-03')).toBe('mar 2027');
    expect(nombreDelMes('2027-12-01')).toBe('dic 2027');
  });
});
