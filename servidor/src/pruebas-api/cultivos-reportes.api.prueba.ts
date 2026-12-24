/** CU-10: los reportes de campo y de costos de §13 por API. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeReportes,
  leerReporte,
  type EscenarioDeReportes,
} from './soporte/escenario-de-reportes-de-cultivos.js';

const entorno = usarEntornoApi();
let x: EscenarioDeReportes;
let propietario: ClienteApi;

const reporte = (clave: string) => leerReporte(clave, propietario);

beforeAll(async () => {
  x = await armarEscenarioDeReportes(entorno, 'propietarioreportes');
  propietario = x.propietario;
});

const saldoDe = async (cicloId: string): Promise<number> => {
  const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
  return costos.filas.reduce((suma: number, f: { monto: string }) => suma + Math.round(Number(f.monto) * 100), 0);
};

describe('reportes de dinero por ciclo', () => {
  it('la hoja de costo da por rubro el presupuesto, lo real y la diferencia, con la producción aparte', async () => {
    const hoja = await reporte('hoja-de-costo');

    const delCiclo = hoja.filas.filter((f) => f.ciclo === 'RP-1');
    const jornales = Math.round((Number(x.labor.costoDeJornales) + Number(x.labor.cargaLaboral)) * 100) / 100;
    expect(delCiclo.map((f) => f.rubro)).toEqual(['Insumos', 'Mano de obra']);
    expect(delCiclo[0]).toMatchObject({ presupuesto: '30.00', real: '20.00', diferencia: '-10.00' });
    expect(delCiclo[1]).toMatchObject({ presupuesto: '0.00', real: jornales.toFixed(2) });
    expect(hoja.totales).toMatchObject({ presupuesto: '30.00' });
    const produccion = hoja.secciones.find((s) => s.clave === 'produccion')!.filas;
    expect(produccion.find((f) => f.ciclo === 'RP-1')).toMatchObject({
      ...{ cosechado: '50.0000', cultivo: 'Maíz', superficie: '0.5000', rendimiento: '100.00' },
      deterioroPosible: null,
    });
    expect(hoja.secciones.find((s) => s.clave === 'produccion')!.notas.join(' ')).toContain(
      'Sin precio para revisar el valor neto',
    );
    expect(hoja.notas.join(' ')).toContain('por manzana');
  });

  it('el movimiento de activos biológicos cuadra con el auxiliar de los ciclos', async () => {
    const movimiento = await reporte('movimiento-de-activos-biologicos');

    const [fila] = movimiento.filas;
    expect(fila).toMatchObject({ cultivo: 'Maíz', clase: 'anual', saldoInicial: '0.00' });
    const saldo = (await saldoDe(x.cicloA)) + (await saldoDe(x.cicloB));
    expect(Math.round(Number(fila!.saldoFinal) * 100)).toBe(saldo);
    const partes = ['saldoInicial', 'cargos', 'cosechas', 'perdidas', 'trasladosAActivos', 'otros'];
    const suma = partes.reduce((s, clave) => s + Math.round(Number(fila![clave]) * 100), 0);
    expect(suma).toBe(saldo);
    expect(Number(fila!.perdidas)).toBeLessThan(0);
    expect(Number(fila!.cosechas)).toBeLessThan(0);
  });

  it('cultivos en proceso trae el ciclo con saldo y las partes sin asignar y de la bolsa', async () => {
    const proceso = await reporte('cultivos-en-proceso');

    expect(proceso.filas.find((f) => f.ciclo === 'RP-2')).toMatchObject({
      cultivo: 'Maíz',
      costoAcumulado: '20.00',
      parcelas: '1',
    });
    expect(proceso.secciones.map((s) => s.clave)).toEqual([
      'sin-asignar',
      'bolsas',
      'ciclos-abiertos-con-cosecha-vendida',
    ]);
    expect(proceso.secciones[1]!.filas).toEqual([{ localidad: expect.any(String), saldo: '0.00' }]);
  });

  it('las pérdidas salen con su soporte y marcan las que no tienen acta', async () => {
    const perdidas = await reporte('perdidas-con-soporte');

    expect(perdidas.filas).toEqual([
      expect.objectContaining({ ciclo: 'RP-1', causa: 'granizo', monto: x.perdida.monto, sinActa: 'Sí' }),
    ]);
    expect(perdidas.totales).toEqual({ monto: x.perdida.monto });
  });
});

describe('reportes de campo', () => {
  it('la conciliación de insumos pone lo aplicado contra las salidas a producción de Inventarios', async () => {
    const conciliacion = await reporte('conciliacion-de-insumos');

    expect(conciliacion.filas.find((f) => f.mes === '2026-05-01')).toMatchObject({
      aplicado: '10.0000',
      salido: '10.0000',
      diferencia: '0.0000',
      costoAplicado: '20.00',
    });
  });

  it('los jornales salen por trabajador y los sin IGSS estiman la cuota omitida', async () => {
    const jornales = await reporte('jornales');
    const sinIgss = await reporte('jornales-sin-igss');

    expect(jornales.filas.map((f) => [f.trabajador, f.jornales]).sort()).toEqual([
      ['Ana Pérez', '2.00'],
      ['Luis', '1.00'],
    ]);
    expect(sinIgss.filas).toEqual([
      expect.objectContaining({
        trabajador: 'Luis',
        jornales: '1.00',
        base: '91.78',
        cuotaOmitida: '11.63',
        mes: '2026-05-01',
      }),
    ]);
  });

  it('los rendimientos dan el cosechado por hectárea y el registro de aplicaciones lo aplicado', async () => {
    const rendimientos = await reporte('rendimientos');
    const registro = await reporte('registro-de-aplicaciones');

    expect(rendimientos.filas).toEqual([
      expect.objectContaining({ ciclo: 'RP-1', cosechado: '50.0000', cultivo: 'Maíz', variedad: 'Sin variedad' }),
    ]);
    expect(Number(rendimientos.filas[0]!.rendimiento)).toBeGreaterThan(0);
    expect(registro.filas.map((f) => [f.ciclo, f.aplicador, f.cantidad])).toEqual([
      ['RP-1', 'Juan Aplicador', '10.0000'],
      ['RP-2', 'Juan Aplicador', '10.0000'],
    ]);
    expect(registro.secciones[0]!.clave).toBe('cosechas-en-carencia');
  });
});
