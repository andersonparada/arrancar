import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ConceptoNoAdmitidoEnPuesto, DepartamentoInactivo } from '../../../dominio/errores-de-puesto.js';
import {
  DEPARTAMENTO,
  DEPARTAMENTO_INACTIVO,
  casosDeUso,
  codigos,
  conMontos,
  cortador,
  operador,
  secretaria,
} from './puestos-de-prueba.soporte.js';

let casos: Awaited<ReturnType<typeof casosDeUso>>;

beforeEach(async () => {
  casos = await casosDeUso();
});

describe('crear un puesto', () => {
  it('propone los conceptos de oficio del tipo de pago', async () => {
    const sueldo = await casos.crear.ejecutar(operador, secretaria(), conMontos);
    const mixto = await casos.crear.ejecutar(operador, cortador(), conMontos);
    const destajo = await casos.crear.ejecutar(
      operador,
      cortador({ nombre: 'Destajista', tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null }),
      conMontos,
    );

    expect(codigos(sueldo)).toEqual(['SUELDO']);
    expect(codigos(mixto)).toEqual(['JORNAL', 'DESTAJO']);
    expect(codigos(destajo)).toEqual(['DESTAJO']);
  });

  it('el cortador lleva el destajo de Q35 por quintal que se le escribió', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      cortador({
        conceptos: [
          { conceptoId: 'id-jornal', valor: null, cantidad: null },
          { conceptoId: 'id-destajo', valor: '35', cantidad: null },
        ],
      }),
      conMontos,
    );

    expect(creado.conceptos.find(({ codigo }) => codigo === 'DESTAJO')?.valor).toBe('35.0000');
    expect(creado.conceptosDeSistema.map(({ claveDeSistema }) => claveDeSistema)).toEqual([
      'bonificacion_incentivo',
      'septimo_dia',
      'asueto_pagado',
    ]);
  });

  it.each([
    ['el ISR', 'id-isr'],
    ['un descuento', 'id-anticipo'],
    ['la comida', 'id-especie_alimentos_campo'],
    ['la vivienda', 'id-ventaja_economica'],
    ['la bonificación incentivo', 'id-bonificacion_incentivo'],
    ['el séptimo día', 'id-septimo_dia'],
    ['un concepto que no existe', 'id-no-existe'],
  ])('no admite %s', async (_caso, conceptoId) => {
    const pedido = secretaria({ conceptos: [{ conceptoId, valor: null, cantidad: null }] });

    await expect(casos.crear.ejecutar(operador, pedido, conMontos)).rejects.toThrow(ConceptoNoAdmitidoEnPuesto);
  });

  it('exige que el departamento exista y esté activo', async () => {
    await expect(
      casos.crear.ejecutar(operador, secretaria({ departamentoId: DEPARTAMENTO_INACTIVO }), conMontos),
    ).rejects.toThrow(DepartamentoInactivo);
    await expect(
      casos.crear.ejecutar(operador, secretaria({ departamentoId: randomUUID() }), conMontos),
    ).rejects.toThrow(RecursoNoEncontrado);
    const creado = await casos.crear.ejecutar(operador, secretaria({ departamentoId: DEPARTAMENTO }), conMontos);

    expect(creado.departamentoNombre).toBe('Campo');
  });

  it('el trabajo manual pagado cada mes avisa del plazo del art. 92', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      secretaria({ claseDeTrabajo: 'manual', periodicidad: 'mensual' }),
      conMontos,
    );

    expect(creado.avisos.map(({ codigo }) => codigo)).toContain('periodo_de_pago_mayor_al_legal');
  });

  it('un salario bajo el mínimo avisa en qué circunscripción', async () => {
    const jornal = await casos.crear.ejecutar(operador, cortador({ salarioBase: '100.00' }), conMontos);
    const justo = await casos.crear.ejecutar(operador, cortador({ nombre: 'Otro', salarioBase: '119.21' }), conMontos);

    expect(jornal.avisos.find(({ codigo }) => codigo === 'puesto_bajo_minimo')?.mensaje).toContain('circunscripción 2');
    expect(justo.avisos.map(({ codigo }) => codigo)).not.toContain('puesto_bajo_minimo');
  });
});

describe('proponer un puesto', () => {
  it('con jornal, destajo o mixto propone trabajo manual por temporada y lo que el motor agrega', async () => {
    const propuesta = await casos.proponer.ejecutar(operador, 'mixto');

    expect(propuesta).toMatchObject({ claseDeTrabajo: 'manual', tipoDeContrato: 'obra_determinada' });
    expect(codigos(propuesta)).toEqual(['JORNAL', 'DESTAJO']);
    expect(propuesta.conceptosDeSistema).toHaveLength(3);
  });

  it('con sueldo propone contrato indefinido y deja la clase de trabajo al usuario', async () => {
    const propuesta = await casos.proponer.ejecutar(operador, 'sueldo');

    expect(propuesta).toMatchObject({ claseDeTrabajo: null, tipoDeContrato: 'indefinido' });
    expect(codigos(propuesta)).toEqual(['SUELDO']);
  });
});
