import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ContraReal, FilaDelReporte, RealSinRubro } from '../../servicios/contra-real.api';
import type { Presupuesto } from '../../servicios/presupuestos.api';
import { loAparte } from './aparte';
import { seccionesDeComoVa } from './como-va';
import { presupuestoPorOmision } from './presupuesto-por-omision';

const ENERO = '2027-01-01';
const FEBRERO = '2027-02-01';
const porMes = (presupuesto: string, real: string | null, febrero = '0.00') => [
  { mes: ENERO, presupuesto, real },
  { mes: FEBRERO, presupuesto: febrero, real: real === null ? null : '0.00' },
];

const fila = (cambios: Partial<FilaDelReporte> = {}): FilaDelReporte => ({
  ...{ rubroId: 'luz', nombre: 'Luz', grupo: null, motivoSinComparar: null },
  ...{ original: '100.00', vigente: '100.00', real: '80.00', disponible: '20.00', facturadoSinContabilizar: '0.00' },
  ...{ porMes: porMes('100.00', '80.00'), ajustes: [], traidoAlIniciar: [] },
  ...cambios,
});

const sinRubro: RealSinRubro = {
  ...{ real: '50.00', facturadoSinContabilizar: '0.00', ajustes: [], traidoAlIniciar: [] },
  porMes: [{ mes: ENERO, presupuesto: '0.00', real: '50.00' }],
  ...{ detalle: [{ id: 'c', nombre: 'Varios', monto: '50.00' }], detalleOculto: false },
};

const reporte = (cambios: Partial<ContraReal> = {}): ContraReal => ({
  meses: [ENERO, FEBRERO],
  secciones: [{ mide: 'gasto', rubros: [fila()], sinRubro }],
  ...{ costoDeLoVendido: null, siembras: null, avisos: [] },
  notasDeComprasAnteriores: { gasto: '0.00', compra: '0.00', inversion: '0.00' },
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('presupuestado y gastado en pantalla', () => {
  it('lo que no tiene rubro también resta del total de la sección', () => {
    const [gastos] = seccionesDeComoVa(reporte(), 'todo');

    expect(gastos!.resumen).toMatchObject({ presupuestado: '100.00', real: '130.00', tono: 'mal' });
    expect(gastos!.resumen!.frase).toContain('Se pasó por');
    expect(gastos!.rubros.map((r) => r.nombre)).toEqual(['Luz', 'Sin rubro']);
    expect(gastos!.rubros[1]!.frase).toContain('Gastado');
  });

  it('en un mes avisa de lo que falta contabilizar', () => {
    const secciones = [{ mide: 'gasto' as const, rubros: [fila({ facturadoSinContabilizar: '10.00' })], sinRubro }];

    const [gastos] = seccionesDeComoVa(reporte({ secciones }), ENERO);

    expect(gastos!.resumen!.notas[0]).toContain('sin contabilizar');
  });

  it('en un mes sin nada no sale la sección', () => {
    expect(seccionesDeComoVa(reporte(), FEBRERO)).toEqual([]);
  });

  it('lo que no se compara no se muestra en cero ni entra al total', () => {
    const sinCuenta = fila({ motivoSinComparar: 'sin_cuenta', real: null, disponible: null });
    const secciones = [{ mide: 'gasto' as const, rubros: [sinCuenta], sinRubro: null }];

    const [gastos] = seccionesDeComoVa(reporte({ secciones }), 'todo');

    expect(gastos!.resumen).toBeNull();
    expect(gastos!.rubros[0]).toMatchObject({ frase: 'No se compara', porcentaje: null });
  });

  it('en ingresos, pasarse es bueno', () => {
    const ventas = fila({ real: '150.00', disponible: '-50.00' });
    const secciones = [{ mide: 'ingreso' as const, rubros: [ventas], sinRubro: null }];

    const [ingresos] = seccionesDeComoVa(reporte({ secciones }), 'todo');

    expect(ingresos!.resumen).toMatchObject({ tono: 'bien', porcentaje: 100 });
  });

  it('las siembras van aparte y solo si tienen algo', () => {
    const siembras = { porMes: [{ mes: ENERO, monto: '30.00' }], insumos: '30.00', manoDeObra: '0.00', otros: '0.00' };

    expect(loAparte(reporte({ siembras }), 'todo')).toMatchObject([{ clave: 'siembras', total: '30.00' }]);
    expect(loAparte(reporte({ siembras }), FEBRERO)).toEqual([]);
  });

  it('abre el principal que cubre hoy', () => {
    const uno = (id: string, esPrincipal: boolean) =>
      ({ id, esPrincipal, estado: 'aprobado', mesInicial: ENERO, meses: 12 }) as Presupuesto;

    expect(presupuestoPorOmision([uno('a', false), uno('b', true)], '2027-03-01')).toBe('b');
    expect(presupuestoPorOmision([], '2027-03-01')).toBeNull();
  });
});
