import { describe, expect, it } from 'vitest';
import { armarBalanceGeneral } from './balance-general.js';
import { armarCambiosEnElPatrimonio } from './cambios-en-el-patrimonio.js';
import { unirFilas, unirSecciones } from './comparativo.js';
import { cuentasDeEjemplo } from './cuentas-de-estado.soporte.js';
import { armarEstadoDeResultados } from './estado-de-resultados.js';
import { saldosPorRubro } from './estado.js';
import { armarFlujoDeEfectivo } from './flujo-de-efectivo.js';
import { armarInventario } from './inventario.js';

/** Debe − Haber de cada cuenta (en centavos) de una empresa pequeña en su primer año; suman cero. */
const SALDOS = new Map<string, number>([
  ['caja', 4_000_000],
  ['clientes', 5_000_000],
  ['equipo', 6_000_000],
  ['depreciacion', -600_000],
  ['proveedores', -300_000],
  ['prestamo', -2_000_000],
  ['capital', -10_000_000],
  ['ventas', -5_000_000],
  ['gastos', 2_000_000],
  ['gasto-depreciacion', 600_000],
  ['isr', 300_000],
]);
const UTILIDAD = 2_100_000;
const cuentas = cuentasDeEjemplo();
const fila = (
  secciones: Array<{ clave: string; filas: Array<{ clave: string; importeCentavos: number }> }>,
  clave: string,
) => secciones.flatMap((s) => s.filas).find((f) => f.clave === clave)?.importeCentavos;

describe('armarBalanceGeneral', () => {
  const balance = armarBalanceGeneral({
    saldos: saldosPorRubro(cuentas, SALDOS),
    resultados: { delEjercicioCentavos: UTILIDAD, deEjerciciosAnterioresCentavos: 0 },
  });

  it('separa corriente y no corriente y deja la depreciación restando en su rubro', () => {
    const [corriente, noCorriente] = balance.secciones;

    expect(corriente!.totalCentavos).toBe(9_000_000);
    expect(noCorriente!.totalCentavos).toBe(5_400_000);
    expect(fila([noCorriente!], 'propiedad_planta_y_equipo')).toBe(5_400_000);
  });

  it('el pasivo y el patrimonio van en su saldo natural, con el resultado sin cerrar en el patrimonio', () => {
    expect(balance.totalPasivoCentavos).toBe(2_300_000);
    expect(fila(balance.secciones, 'capital')).toBe(10_000_000);
    expect(fila(balance.secciones, 'resultado_del_ejercicio')).toBe(UTILIDAD);
    expect(balance.totalPatrimonioCentavos).toBe(12_100_000);
  });

  it('cuadra: el activo es el pasivo más el patrimonio', () => {
    expect(balance.totalActivoCentavos).toBe(14_400_000);
    expect(balance.cuadra).toBe(true);
  });

  it('el resultado de años anteriores sin cerrar va en resultados acumulados', () => {
    const siguiente = armarBalanceGeneral({
      saldos: saldosPorRubro(cuentas, SALDOS),
      resultados: { delEjercicioCentavos: 0, deEjerciciosAnterioresCentavos: UTILIDAD },
    });

    expect(fila(siguiente.secciones, 'resultados_acumulados')).toBe(UTILIDAD);
    expect(fila(siguiente.secciones, 'resultado_del_ejercicio')).toBe(0);
    expect(siguiente.cuadra).toBe(true);
  });

  it('sin el resultado no cuadra: lo avisa en vez de ocultarlo', () => {
    const sinResultado = armarBalanceGeneral({
      saldos: saldosPorRubro(cuentas, SALDOS),
      resultados: { delEjercicioCentavos: 0, deEjerciciosAnterioresCentavos: 0 },
    });

    expect(sinResultado.cuadra).toBe(false);
  });
});

describe('armarEstadoDeResultados', () => {
  const estado = armarEstadoDeResultados(saldosPorRubro(cuentas, SALDOS));
  const utilidad = (clave: string) => estado.utilidades.find((u) => u.clave === clave)?.importeCentavos;

  it('los ingresos suman, los gastos restan y acumula las cuatro utilidades', () => {
    expect(fila(estado.secciones, 'ingresos_ordinarios')).toBe(5_000_000);
    expect(fila(estado.secciones, 'gastos_de_administracion')).toBe(-2_600_000);
    expect(utilidad('utilidad_bruta')).toBe(5_000_000);
    expect(utilidad('utilidad_de_operacion')).toBe(2_400_000);
    expect(utilidad('utilidad_antes_del_isr')).toBe(2_400_000);
    expect(utilidad('utilidad_neta')).toBe(UTILIDAD);
  });
});

describe('armarFlujoDeEfectivo', () => {
  const flujo = armarFlujoDeEfectivo({ cuentas, movimientos: SALDOS });

  it('arranca con el resultado neto y ajusta por la variación de cada rubro, en orden', () => {
    expect(flujo.resultadoNetoCentavos).toBe(UTILIDAD);
    expect(flujo.operacion.filas.map((f) => [f.clave, f.importeCentavos])).toEqual([
      ['resultado_neto', UTILIDAD],
      ['cuentas_por_cobrar', -5_000_000],
      ['propiedad_planta_y_equipo', 600_000],
      ['proveedores', 300_000],
    ]);
    expect(flujo.operacion.totalCentavos).toBe(-2_000_000);
  });

  it('inversión y financiamiento salen de las cuentas con esa clase', () => {
    expect(flujo.inversion.totalCentavos).toBe(-6_000_000);
    expect(flujo.financiamiento.totalCentavos).toBe(12_000_000);
  });

  it('la variación calculada es la que tuvo la caja', () => {
    expect(flujo.sinClasificarCentavos).toBe(0);
    expect(flujo.variacionCalculadaCentavos).toBe(4_000_000);
  });

  it('lo que mueve una cuenta de balance sin clase de flujo se muestra aparte', () => {
    const sinClase = cuentasDeEjemplo().map((c) => (c.id === 'clientes' ? { ...c, claseDeFlujo: null } : c));

    const resultado = armarFlujoDeEfectivo({ cuentas: sinClase, movimientos: SALDOS });

    expect(resultado.sinClasificarCentavos).toBe(-5_000_000);
    expect(resultado.variacionCalculadaCentavos).toBe(4_000_000);
  });
});

describe('flujo de efectivo: lo que mueve la depreciación acumulada', () => {
  const acumulada = {
    id: 'acumulada',
    codigo: '1.2.99',
    nombre: 'Depreciación acumulada',
    naturaleza: 'acreedora' as const,
    tipo: 'balance' as const,
    rubro: 'propiedad_planta_y_equipo' as const,
    corriente: false,
    claseDeFlujo: 'operacion' as const,
    esDeDetalle: true,
  };

  it('en operación se llama depreciación; en inversión, variación del rubro', () => {
    const movimientos = new Map([['acumulada', -50_000]]);
    const enOperacion = armarFlujoDeEfectivo({ cuentas: [acumulada], movimientos });
    const inversion = { ...acumulada, claseDeFlujo: 'inversion' as const };
    const enInversion = armarFlujoDeEfectivo({ cuentas: [inversion], movimientos });

    expect(enOperacion.operacion.filas.map((f) => f.nombre)).toContain('Depreciaciones de Propiedad, planta y equipo');
    expect(enInversion.inversion.filas.map((f) => f.nombre)).toEqual(['Variación en Propiedad, planta y equipo']);
  });
});

describe('armarInventario', () => {
  const inventario = armarInventario({
    cuentas,
    saldos: SALDOS,
    resultados: { delEjercicioCentavos: UTILIDAD, deEjerciciosAnterioresCentavos: 0 },
  });
  const grupo = (clave: string) => inventario.grupos.find((g) => g.clave === clave)!;

  it('lista las cuentas de detalle con saldo, cuenta por cuenta, en activo, pasivo y patrimonio', () => {
    expect(grupo('activo').lineas.map((l) => l.codigo)).toEqual(['caja', 'clientes', 'equipo', 'depreciacion']);
    expect(grupo('activo').totalCentavos).toBe(14_400_000);
    expect(grupo('pasivo').totalCentavos).toBe(2_300_000);
  });

  it('suma al patrimonio el resultado sin cerrar y cuadra', () => {
    const lineas = grupo('patrimonio').lineas;

    expect(lineas.at(-1)).toMatchObject({
      cuentaId: null,
      nombre: 'Resultado del ejercicio',
      importeCentavos: UTILIDAD,
    });
    expect(inventario.cuadra).toBe(true);
  });
});

describe('estado de cambios en el patrimonio y comparativos', () => {
  it('lee la variación de cada rubro entre el principio y el final', () => {
    const al = (resultados: { delEjercicioCentavos: number; deEjerciciosAnterioresCentavos: number }) =>
      armarBalanceGeneral({ saldos: saldosPorRubro(cuentas, SALDOS), resultados }).secciones.at(-1)!;

    const cambios = armarCambiosEnElPatrimonio(
      al({ delEjercicioCentavos: 0, deEjerciciosAnterioresCentavos: 0 }),
      al({ delEjercicioCentavos: 0, deEjerciciosAnterioresCentavos: UTILIDAD }),
    );

    expect(cambios.filas.find((f) => f.clave === 'resultados_acumulados')).toMatchObject({
      inicialCentavos: 0,
      variacionCentavos: UTILIDAD,
      finalCentavos: UTILIDAD,
    });
    expect(cambios.variacionCentavos).toBe(UTILIDAD);
  });

  it('une por clave: lo que solo tenía un período queda con cero en el otro y se pueden quitar los ceros', () => {
    const actual = [
      { clave: 'a', nombre: 'A', importeCentavos: 100 },
      { clave: 'b', nombre: 'B', importeCentavos: 0 },
    ];
    const anterior = [
      { clave: 'c', nombre: 'C', importeCentavos: 50 },
      { clave: 'b', nombre: 'B', importeCentavos: 0 },
    ];

    expect(unirFilas(actual, anterior).map((f) => [f.clave, f.actualCentavos, f.anteriorCentavos])).toEqual([
      ['a', 100, 0],
      ['b', 0, 0],
      ['c', 0, 50],
    ]);
    expect(unirFilas(actual, anterior, true).map((f) => f.clave)).toEqual(['a', 'c']);
  });

  it('une secciones por clave aunque el período comparado no la tenga', () => {
    const seccion = {
      clave: 's',
      nombre: 'S',
      filas: [{ clave: 'a', nombre: 'A', importeCentavos: 5 }],
      totalCentavos: 5,
    };

    const unidas = unirSecciones([seccion], []);

    expect(unidas[0]).toMatchObject({ actualCentavos: 5, anteriorCentavos: 0 });
    expect(unidas[0]!.filas[0]).toMatchObject({ actualCentavos: 5, anteriorCentavos: 0 });
  });
});
