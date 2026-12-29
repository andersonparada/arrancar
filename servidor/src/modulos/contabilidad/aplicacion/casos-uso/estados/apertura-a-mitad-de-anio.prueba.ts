import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { cuentaDeEstado } from '../../../dominio/estados/cuentas-de-estado.soporte.js';
import { InicioContable } from '../../../dominio/inicio.js';
import { armarDependenciasDeEstados } from '../../../pruebas/dobles-de-estados.js';
import { VerCambiosEnElPatrimonio } from './ver-cambios-en-el-patrimonio.js';
import { VerEstadoDeResultados } from './ver-estado-de-resultados.js';
import { VerFlujoDeEfectivo } from './ver-flujo-de-efectivo.js';

const operador = operadorDePrueba();
const RANGO = { desde: '2027-01-01', hasta: '2027-12-31' };
const LLAVE = `${RANGO.desde}|${RANGO.hasta}`;

/** El segundo cierre de QA-19: lo movido desde el 1 de febrero, sin la apertura. */
const DESPUES = new Map([
  ['caja', 3_500_000],
  ['proveedores', -900_000],
  ['capital', 8_000_000],
  ['ventas', -11_500_000],
  ['isr', 900_000],
]);
/** Lo de enero, que entra por la apertura: Q30,000 de resultado. */
const DE_LA_APERTURA = new Map([
  ['ventas', -5_000_000],
  ['gastos', 2_000_000],
]);

let escenario: Awaited<ReturnType<typeof armarDependenciasDeEstados>>;

beforeEach(async () => {
  escenario = await armarDependenciasDeEstados();
  const { consultas, inicios } = escenario;
  consultas.cuentasDeLaEmpresa.push(
    cuentaDeEstado('delEjercicio', { rubro: 'resultado_del_ejercicio', claseDeFlujo: 'financiamiento' }),
  );
  inicios.vaciar();
  await inicios.agregar(
    InicioContable.crear(Identificador.desde(crypto.randomUUID()), {
      fecha: '2027-02-01',
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
      plantilla: null,
      firmaRepresentante: null,
      firmaContador: null,
      registroDelContador: null,
    }),
  );
  const conApertura = new Map(DESPUES);
  for (const [id, valor] of DE_LA_APERTURA) conApertura.set(id, (conApertura.get(id) ?? 0) + valor);
  consultas.movimientosPorRango.set(LLAVE, conApertura);
  consultas.movimientosSinApertura.set(LLAVE, DESPUES);
  consultas.llevadoPorRango.set(`${LLAVE}|apertura`, DE_LA_APERTURA);
  consultas.saldosAlInicioPorRango.set(LLAVE, new Map([['caja', 53_000_000]]));
  consultas.saldosPorCorte.set(RANGO.hasta, new Map([['caja', 56_500_000]]));
});

describe('los estados con una apertura a mitad de año', () => {
  it('el flujo parte del resultado del estado de resultados y resta lo de la apertura', async () => {
    const flujo = await new VerFlujoDeEfectivo(escenario.dependencias).ejecutar(operador, RANGO);

    expect(flujo.operacion.filas.map((f) => [f.nombre, f.actual])).toEqual([
      ['Resultado neto del período', '136000.00'],
      ['Menos: resultado anterior al 01/02/2027, incluido en la apertura', '-30000.00'],
      ['Variación en Proveedores', '9000.00'],
    ]);
    expect(flujo).toMatchObject({
      operacion: { actual: '115000.00' },
      financiamiento: { actual: '-80000.00' },
      variacionDelEfectivo: { actual: '35000.00' },
      cuadra: true,
    });
    expect(flujo.notas).toEqual([expect.stringContaining('La contabilidad empezó el 01/02/2027')]);
  });

  it('una pérdida de la apertura se suma', async () => {
    escenario.consultas.llevadoPorRango.set(`${LLAVE}|apertura`, new Map([['gastos', 500_000]]));

    const flujo = await new VerFlujoDeEfectivo(escenario.dependencias).ejecutar(operador, RANGO);
    const estado = await new VerEstadoDeResultados(escenario.dependencias).ejecutar(operador, RANGO);

    expect(flujo.operacion.filas[1]).toMatchObject({
      nombre: 'Más: pérdida anterior al 01/02/2027, incluida en la apertura',
      actual: '5000.00',
    });
    expect(estado.notas[0]).toContain('una pérdida neta de Q5,000.00 anterior al 01/02/2027');
  });

  it('el estado de resultados dice cuánto es anterior a la contabilidad', async () => {
    const estado = await new VerEstadoDeResultados(escenario.dependencias).ejecutar(operador, RANGO);

    expect(estado.utilidades.at(-1)!.actual).toBe('136000.00');
    expect(estado.notas).toEqual([
      'Incluye Q30,000.00 de resultado neto anterior al 01/02/2027, cargado en la apertura (ingresos Q50,000.00, costos y gastos Q20,000.00).',
    ]);
  });

  it('en el comparativo del año siguiente la nota habla de la columna comparada y la fila queda tras el neto', async () => {
    const rango = { desde: '2028-01-01', hasta: '2028-12-31' };

    const flujo = await new VerFlujoDeEfectivo(escenario.dependencias).ejecutar(operador, rango);

    expect(flujo.operacion.filas[1]).toMatchObject({ clave: 'resultado_de_la_apertura', anterior: '-30000.00' });
    expect(flujo.notas).toEqual([expect.stringContaining('En la columna comparada: ')]);
  });

  it('el patrimonio avisa que su saldo inicial no trae ese resultado', async () => {
    const cambios = await new VerCambiosEnElPatrimonio(escenario.dependencias).ejecutar(operador, { ejercicio: 2027 });

    expect(cambios.notas).toEqual(['El saldo inicial es el de la apertura sin el resultado anterior al 01/02/2027.']);
  });

  it.each([
    {
      caso: 'ganancia',
      cifra: -3_000_000,
      resultados: 'No incluye Q30,000.00 de resultado anterior al 01/02/2027,',
      flujo: 'El resultado neto no incluye los Q30,000.00 de resultado anterior a esa fecha',
      patrimonio: 'El saldo inicial incluye Q30,000.00 de resultado anterior al 01/02/2027,',
    },
    {
      caso: 'pérdida',
      cifra: 3_000_000,
      resultados: 'No incluye una pérdida de Q30,000.00 anterior al 01/02/2027,',
      flujo: 'El resultado neto no incluye la pérdida de Q30,000.00 anterior a esa fecha',
      patrimonio: 'El saldo inicial ya descuenta una pérdida de Q30,000.00 anterior al 01/02/2027,',
    },
  ])('una $caso en una sola cifra no lleva renglón, pero sí nota en los tres estados', async (esperado) => {
    const { consultas, dependencias } = escenario;
    consultas.llevadoPorRango.set(`${LLAVE}|apertura`, new Map([['delEjercicio', esperado.cifra]]));
    consultas.movimientosPorRango.set(LLAVE, DESPUES);

    const estado = await new VerEstadoDeResultados(dependencias).ejecutar(operador, RANGO);
    const flujo = await new VerFlujoDeEfectivo(dependencias).ejecutar(operador, RANGO);
    const cambios = await new VerCambiosEnElPatrimonio(dependencias).ejecutar(operador, { ejercicio: 2027 });

    expect(estado.utilidades.at(-1)!.actual).toBe('106000.00');
    expect(flujo.operacion.filas.map((f) => f.clave)).not.toContain('resultado_de_la_apertura');
    expect(estado.notas).toEqual([expect.stringContaining(esperado.resultados)]);
    expect(flujo.notas).toEqual([expect.stringContaining(esperado.flujo)]);
    expect(cambios.notas).toEqual([expect.stringContaining(esperado.patrimonio)]);
  });

  it('con el detalle y además una cifra, cada cosa lleva su nota', async () => {
    const conLaCifra = new Map([...DE_LA_APERTURA, ['delEjercicio', -1_000_000]]);
    escenario.consultas.llevadoPorRango.set(`${LLAVE}|apertura`, conLaCifra);

    const estado = await new VerEstadoDeResultados(escenario.dependencias).ejecutar(operador, RANGO);
    const cambios = await new VerCambiosEnElPatrimonio(escenario.dependencias).ejecutar(operador, { ejercicio: 2027 });

    expect(estado.notas).toEqual([
      expect.stringContaining('Incluye Q30,000.00 de resultado neto'),
      expect.stringContaining('No incluye Q10,000.00'),
    ]);
    expect(cambios.notas).toEqual([
      expect.stringContaining('detallado en ventas y gastos.'),
      expect.stringContaining('El saldo inicial incluye Q10,000.00'),
    ]);
  });

  it('un rango sin apertura no lleva notas', async () => {
    const marzo = { desde: '2027-03-01', hasta: '2027-03-31' };

    const estado = await new VerEstadoDeResultados(escenario.dependencias).ejecutar(operador, marzo);

    expect(estado.notas).toEqual([]);
  });
});
