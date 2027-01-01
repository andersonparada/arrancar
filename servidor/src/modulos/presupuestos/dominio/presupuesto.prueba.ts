import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { lineasDeCambio, type RenglonVigente } from './cambios.js';
import { PresupuestoNoEditable } from './errores-de-presupuestos.js';
import { desplazarMes, mesesEntre } from './meses.js';
import { Presupuesto } from './presupuesto.js';
import { Renglon, type DatosDeRenglon } from './renglon.js';

const empresaId = Identificador.nuevo<'Empresa'>();
const datos = { nombre: 'Siembra', mesInicial: '2026-11-01', meses: 4 };
const aprobacion = { usuarioId: 'u', en: new Date(), fuente: 'ninguna' as const, esPrincipal: true };

const renglon = (cambios: Partial<DatosDeRenglon> = {}) =>
  Renglon.crear(
    { empresaId, presupuestoId: 'p' },
    {
      ...{ rubroId: 'r', mes: '2026-11-01', descripcion: null, mesesParaPagar: 0 },
      ...{ cantidad: null, costoUnitario: null, monto: '100.00' },
      ...cambios,
    },
  );

describe('presupuesto', () => {
  it('cruza el año y solo admite sus meses', () => {
    const presupuesto = Presupuesto.crear(empresaId, datos);

    expect(() => presupuesto.exigirMes('2027-02-01')).not.toThrow();
    expect(() => presupuesto.exigirMes('2027-03-01')).toThrow('fuera del presupuesto');
    expect(() => presupuesto.exigirMes('2026-10-01')).toThrow('fuera del presupuesto');
    expect(mesesEntre('2026-11-01', '2027-02-01')).toBe(3);
    expect(desplazarMes('2026-11-01', 14)).toBe('2028-01-01');
  });

  it.each([{ nombre: ' ' }, { mesInicial: '2026-11-15' }, { meses: 0 }, { meses: 25 }])('rechaza %o', (cambio) =>
    expect(() => Presupuesto.crear(empresaId, { ...datos, ...cambio })).toThrow(),
  );

  it('aprobado ya no se cambia', () => {
    const presupuesto = Presupuesto.crear(empresaId, datos);
    expect(() => presupuesto.marcarPrincipal(true)).toThrow('Apruebe');
    presupuesto.aprobar(aprobacion);

    expect(presupuesto.instantanea()).toMatchObject({ estado: 'aprobado', esPrincipal: true });
    expect(() => presupuesto.cambiarDatos(datos)).toThrow(PresupuestoNoEditable);
    expect(() => presupuesto.aprobar(aprobacion)).toThrow(PresupuestoNoEditable);
  });
});

describe('renglón', () => {
  it('calcula el monto con la cantidad y el costo, redondeando como la base', () => {
    const calculado = renglon({ cantidad: '2.5', costoUnitario: '0.333', monto: '999' });

    expect(calculado.instantanea().montoCentavos).toBe(83);
  });

  it.each([{ monto: null }, { monto: '-1' }, { cantidad: '0' }, { mesesParaPagar: 25 }, { mes: '2026-11-02' }])(
    'rechaza %o',
    (cambio) => expect(() => renglon(cambio)).toThrow(),
  );

  it('al copiar lleva lo vigente y deja la cantidad solo si sigue cuadrando', () => {
    const original = renglon({ cantidad: '4', costoUnitario: '25' });

    expect(original.datosParaCopiar(10_000)).toMatchObject({ monto: '100.00', cantidad: '4' });
    expect(original.datosParaCopiar(12_500)).toMatchObject({ monto: '125.00', cantidad: null });
  });
});

describe('cambios', () => {
  const origen: RenglonVigente = { id: 'a', mide: 'gasto', vigenteEnCentavos: 10_000 };
  const destino: RenglonVigente = { id: 'b', mide: 'gasto', vigenteEnCentavos: 0 };
  const base = { renglon: origen, trasladoId: 't' };

  it('un traslado suma cero', () => {
    const lineas = lineasDeCambio({ ...base, clase: 'traslado', destino, monto: '60.00' });

    expect(lineas.map((linea) => linea.montoCentavos)).toEqual([-6_000, 6_000]);
    expect(lineas.every((linea) => linea.trasladoId === 't')).toBe(true);
  });

  it('nunca deja un renglón bajo cero ni mezcla lo que se mide', () => {
    expect(() => lineasDeCambio({ ...base, clase: 'reduccion', monto: '100.01' })).toThrow('No se puede quitar');
    expect(() => lineasDeCambio({ ...base, clase: 'ampliacion', monto: '0' })).toThrow('mayor que cero');
    const aCompras = { ...destino, mide: 'compra' as const };
    expect(() => lineasDeCambio({ ...base, clase: 'traslado', destino: aCompras, monto: '1' })).toThrow('miden');
    expect(() => lineasDeCambio({ ...base, clase: 'traslado', destino: origen, monto: '1' })).toThrow('otro renglón');
  });
});
