import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { datosDeEjemplo } from '../../../dominio/conceptos-de-ejemplo.soporte.js';
import {
  ConceptoEnUso,
  ConceptoInvalido,
  FormulaConCiclo,
  FormulaDivisionPorCero,
  FormulaInvalida,
} from '../../../dominio/errores-de-concepto.js';
import { ConceptosEnMemoria } from '../../../pruebas/dobles-de-conceptos.js';
import { CrearConcepto } from './crear-concepto.js';
import { EditarConcepto } from './editar-concepto.js';
import { EliminarConcepto } from './eliminar-concepto.js';
import { ProbarFormula } from './probar-formula.js';

const operador = operadorDePrueba();

let crear: CrearConcepto;
let editar: EditarConcepto;
let eliminar: EliminarConcepto;

beforeEach(() => {
  const registros = new ConceptosEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria: new AuditoriaEnMemoria(),
  };
  crear = new CrearConcepto(dependencias);
  editar = new EditarConcepto(dependencias);
  eliminar = new EliminarConcepto(dependencias);
});

const conFormula = (codigo: string, formulaTexto: string) =>
  datosDeEjemplo({
    codigo,
    nombre: `Concepto ${codigo}`,
    formaDeCalculo: 'formula',
    valor: null,
    formulaTexto,
  });

describe('conceptos con fórmula', () => {
  it('guarda la fórmula escrita y marca si usa la afiliación', async () => {
    const comun = await crear.ejecutar(operador, conFormula('COMUN', 'min(salario_base * 0.10, 500)'));
    const afiliada = await crear.ejecutar(operador, conFormula('AFIL', 'si(afiliado_igss = 1, 1, 2)'));

    expect(comun).toMatchObject({ formaDeCalculo: 'formula', formulaTexto: 'min(salario_base * 0.10, 500)' });
    expect(comun.usaAfiliacion).toBe(false);
    expect(afiliada.usaAfiliacion).toBe(true);
  });

  it('rechaza una fórmula que no se puede analizar', async () => {
    await expect(crear.ejecutar(operador, conFormula('MALA', 'salario_base ^ 2'))).rejects.toThrow(FormulaInvalida);
  });

  it('rechaza el cálculo por fórmula sin fórmula, y la fórmula con otro cálculo', async () => {
    const sinTexto = datosDeEjemplo({ formaDeCalculo: 'formula', valor: null });
    const conTexto = datosDeEjemplo({ formulaTexto: '1 + 1' });

    await expect(crear.ejecutar(operador, sinTexto)).rejects.toThrow(ConceptoInvalido);
    await expect(crear.ejecutar(operador, conTexto)).rejects.toThrow(ConceptoInvalido);
  });

  it('rechaza nombrar un concepto que no existe', async () => {
    await expect(crear.ejecutar(operador, conFormula('UNO', 'FANTASMA * 2'))).rejects.toThrow(FormulaInvalida);
  });

  it('puede nombrar a otro concepto por su código', async () => {
    await crear.ejecutar(operador, datosDeEjemplo({ codigo: 'BASE' }));

    const creado = await crear.ejecutar(operador, conFormula('DERIV', 'BASE * 0.1'));

    expect(creado.formulaTexto).toBe('BASE * 0.1');
  });

  it('rechaza un concepto que se nombra a sí mismo', async () => {
    await expect(crear.ejecutar(operador, conFormula('YO', 'YO + 1'))).rejects.toThrow(FormulaConCiclo);
  });

  it('rechaza el ciclo que cierra una edición, directo o por la cadena', async () => {
    const a = await crear.ejecutar(operador, datosDeEjemplo({ codigo: 'A' }));
    await crear.ejecutar(operador, conFormula('B', 'A + 1'));
    await crear.ejecutar(operador, conFormula('C', 'B + 1'));

    const cerrar = editar.ejecutar(operador, {
      conceptoId: a.id,
      solicitud: conFormula('A', 'C + 1'),
    });

    await expect(cerrar).rejects.toThrow(FormulaConCiclo);
  });

  it('cambiar el código de un concepto que una fórmula nombra no se permite', async () => {
    const base = await crear.ejecutar(operador, datosDeEjemplo({ codigo: 'BASE' }));
    await crear.ejecutar(operador, conFormula('DERIV', 'BASE * 0.1'));

    const renombrar = editar.ejecutar(operador, {
      conceptoId: base.id,
      solicitud: datosDeEjemplo({ codigo: 'OTRO' }),
    });

    await expect(renombrar).rejects.toThrow(ConceptoEnUso);
  });

  it('un concepto que una fórmula nombra no se elimina', async () => {
    const base = await crear.ejecutar(operador, datosDeEjemplo({ codigo: 'BASE' }));
    const derivado = await crear.ejecutar(operador, conFormula('DERIV', 'BASE * 0.1'));

    await expect(eliminar.ejecutar(operador, base.id)).rejects.toThrow(ConceptoEnUso);
    await eliminar.ejecutar(operador, derivado.id);
    await expect(eliminar.ejecutar(operador, base.id)).resolves.toBeUndefined();
  });

  it('editar la fórmula vuelve a analizarla', async () => {
    const creado = await crear.ejecutar(operador, conFormula('F', 'salario_base'));

    const editado = await editar.ejecutar(operador, {
      conceptoId: creado.id,
      solicitud: conFormula('F', 'si(afiliado_igss = 1, 1, 2)'),
    });

    expect(editado.usaAfiliacion).toBe(true);
  });
});

describe('ProbarFormula', () => {
  const probar = (
    formulaTexto: string,
    datos: { variables?: Record<string, string>; conceptos?: Record<string, string> } = {},
  ) => new ProbarFormula().ejecutar({ formulaTexto, variables: {}, parametros: {}, conceptos: {}, ...datos });

  it('calcula con los datos de ejemplo y dice qué usa la fórmula', () => {
    const prueba = probar('min(SUELDO * 0.10, 500)', { conceptos: { SUELDO: '3500' } });

    expect(prueba).toMatchObject({ resultado: '350.00', faltantes: [], usaAfiliacion: false });
    expect(prueba.usos.conceptos).toEqual(['SUELDO']);
  });

  it('sin todos los datos devuelve lo que falta y ningún resultado', () => {
    expect(probar('salario_base * 2')).toMatchObject({ resultado: null, faltantes: ['salario_base'] });
  });

  it('un error de la fórmula sale como error esperado', () => {
    expect(() => probar('1 +')).toThrow(FormulaInvalida);
    expect(() => probar('1 / 0')).toThrow(FormulaDivisionPorCero);
  });
});
