import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  RUTA_DE_ESTADOS,
  prepararEscenarioDeEstados,
  type EscenarioDeEstados,
} from './soporte/escenario-de-estados-api.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;

const pedir = async (ruta: string, consulta: string) => {
  const respuesta = await escenario.cuenta.propietario.get(`${RUTA_DE_ESTADOS}/${ruta}?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

interface Fila {
  clave: string;
  actual: string;
  anterior: string;
}
interface Seccion extends Fila {
  filas: Fila[];
}
const fila = (secciones: Seccion[], clave: string) => secciones.flatMap((s) => s.filas).find((f) => f.clave === clave);

beforeAll(async () => {
  escenario = await prepararEscenarioDeEstados(entorno, 'estadosfinancieros');
});

describe('Balance general', () => {
  it('trae el balance al 31 de diciembre, cuadrado, con el rótulo del marco y los firmantes', async () => {
    const balance = await pedir('balance-general', 'corte=2026-12-31');

    expect(balance).toMatchObject({
      corte: '2026-12-31',
      corteAnterior: '2025-12-31',
      rotulo: 'Preparados conforme a la NIIF para las Pymes (IASB), edición 2015',
      firmantes: { representante: 'Ana Pérez', contador: 'Luis Gómez', registroDelContador: '1234' },
      totalActivo: { actual: '144000.00', anterior: '0.00' },
      totalPasivo: { actual: '23000.00', anterior: '0.00' },
      totalPatrimonio: { actual: '121000.00', anterior: '0.00' },
      cuadra: true,
    });
    expect(balance.secciones.map((s: Seccion) => [s.clave, s.actual])).toEqual([
      ['activo_corriente', '90000.00'],
      ['activo_no_corriente', '54000.00'],
      ['pasivo_corriente', '3000.00'],
      ['pasivo_no_corriente', '20000.00'],
      ['patrimonio', '121000.00'],
    ]);
    expect(fila(balance.secciones, 'resultado_del_ejercicio')?.actual).toBe('21000.00');
  });

  it('el año siguiente, sin cierre anual, el resultado sin cerrar pasa a resultados acumulados y el comparativo es 2026', async () => {
    const balance = await pedir('balance-general', 'corte=2027-12-31');

    expect(balance).toMatchObject({ corteAnterior: '2026-12-31', cuadra: true });
    expect(fila(balance.secciones, 'resultados_acumulados')).toMatchObject({ actual: '21000.00', anterior: '0.00' });
    expect(fila(balance.secciones, 'resultado_del_ejercicio')).toMatchObject({ actual: '0.00', anterior: '21000.00' });
    expect(balance.totalActivo).toEqual({ actual: '144000.00', anterior: '144000.00' });
  });

  it('pide la fecha de corte', async () => {
    const respuesta = await escenario.cuenta.propietario.get(`${RUTA_DE_ESTADOS}/balance-general`);

    expect(respuesta.estado).toBe(400);
  });
});

describe('Estado de resultados', () => {
  it('trae los rubros y las utilidades del año', async () => {
    const estado = await pedir('estado-de-resultados', 'desde=2026-01-01&hasta=2026-12-31');

    expect(estado.hastaAnterior).toBe('2025-12-31');
    expect(fila(estado.secciones, 'ingresos_ordinarios')?.actual).toBe('50000.00');
    expect(fila(estado.secciones, 'gastos_de_administracion')?.actual).toBe('-29000.00');
    expect(estado.utilidades.map((u: Fila) => [u.clave, u.actual])).toEqual([
      ['utilidad_bruta', '50000.00'],
      ['utilidad_de_operacion', '21000.00'],
      ['utilidad_antes_del_isr', '21000.00'],
      ['utilidad_neta', '21000.00'],
    ]);
  });

  it('un trimestre solo cuenta lo de sus fechas', async () => {
    const estado = await pedir('estado-de-resultados', 'desde=2026-04-01&hasta=2026-06-30');

    expect(estado.utilidades.at(-1)).toMatchObject({ actual: '24000.00' });
  });

  it('rechaza un rango al revés', async () => {
    const respuesta = await escenario.cuenta.propietario.get(
      `${RUTA_DE_ESTADOS}/estado-de-resultados?desde=2026-02-01&hasta=2026-01-01`,
    );

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('rango_de_fechas_invalido');
  });
});

describe('Flujo de efectivo indirecto', () => {
  it('la apertura es el efectivo inicial y no un flujo de financiamiento; arranca con el resultado neto y cuadra con la caja', async () => {
    const flujo = await pedir('flujo-de-efectivo', 'desde=2026-01-01&hasta=2026-12-31');

    expect(flujo.operacion.filas.map((f: Fila) => [f.clave, f.actual])).toEqual([
      ['resultado_neto', '21000.00'],
      ['cuentas_por_cobrar', '-50000.00'],
      ['propiedad_planta_y_equipo', '6000.00'],
      ['proveedores', '3000.00'],
    ]);
    expect(flujo).toMatchObject({
      operacion: { actual: '-20000.00' },
      inversion: { actual: '-60000.00' },
      financiamiento: { actual: '20000.00' },
      sinClasificar: { actual: '0.00' },
      variacionDelEfectivo: { actual: '-60000.00' },
      efectivoAlInicio: { actual: '100000.00' },
      efectivoAlFinal: { actual: '40000.00' },
      cuadra: true,
    });
  });
});

describe('Estado de cambios en el patrimonio', () => {
  it('el capital de la apertura es lo que había, no un aporte del ejercicio; trae la variación y lo que hay por rubro', async () => {
    const cambios = await pedir('cambios-en-el-patrimonio', 'ejercicio=2026');

    expect(cambios.filas.find((f: { clave: string }) => f.clave === 'capital')).toMatchObject({
      inicial: '100000.00',
      variacion: '0.00',
      final: '100000.00',
    });
    expect(cambios.total.final).toBe('121000.00');
  });
});

describe('Libro de Inventarios', () => {
  it('trae el inventario inicial de la apertura y el balance detallado por cuenta, con firmantes', async () => {
    const libro = await pedir('libro-de-inventarios', 'ejercicio=2026');

    expect(libro.fechaDeInicio).toBe('2026-01-01');
    expect(libro.firmantes.contador).toBe('Luis Gómez');
    expect(libro.inventarioInicial.grupos.map((g: { total: string }) => g.total)).toEqual([
      '100000.00',
      '0.00',
      '100000.00',
    ]);
    const activo = libro.balanceDetallado.grupos[0];
    expect(activo.lineas.map((l: { codigo: string; importe: string }) => [l.codigo, l.importe])).toEqual([
      ['1.1', '40000.00'],
      ['1.2', '50000.00'],
      ['1.3', '60000.00'],
      ['1.4', '-6000.00'],
    ]);
    expect(libro.balanceDetallado).toMatchObject({ fecha: '2026-12-31', cuadra: true });
  });

  it('otro ejercicio no tiene inventario inicial', async () => {
    const libro = await pedir('libro-de-inventarios', 'ejercicio=2027');

    expect(libro.inventarioInicial).toBeNull();
    expect(libro.balanceDetallado.cuadra).toBe(true);
  });
});

describe('permisos', () => {
  it('piden contabilidad.reportes.ver', async () => {
    const sinPermiso = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Sin',
      apellidos: 'Reportes',
      permisos: ['contabilidad.inicio.ver'],
    });
    const conPermiso = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Con',
      apellidos: 'Reportes',
      permisos: ['contabilidad.reportes.ver'],
    });

    expect((await sinPermiso.get(`${RUTA_DE_ESTADOS}/balance-general?corte=2026-12-31`)).estado).toBe(403);
    expect((await conPermiso.get(`${RUTA_DE_ESTADOS}/balance-general?corte=2026-12-31`)).estado).toBe(200);
  });
});
