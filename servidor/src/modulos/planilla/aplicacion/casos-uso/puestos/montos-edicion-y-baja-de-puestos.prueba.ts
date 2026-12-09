import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import {
  casosDeUso,
  codigos,
  conMontos,
  cortador,
  operador,
  secretaria,
  sinMontos,
} from './puestos-de-prueba.soporte.js';

let casos: Awaited<ReturnType<typeof casosDeUso>>;

beforeEach(async () => {
  casos = await casosDeUso();
});

describe('montos del puesto (planilla.montos.ver)', () => {
  it('quien no ve montos no puede escribir salario ni valores', async () => {
    await expect(casos.crear.ejecutar(operador, secretaria(), sinMontos)).rejects.toThrow(MontosSinPermiso);
    const conValor = secretaria({
      salarioBase: null,
      unidadDelSalario: null,
      conceptos: [{ conceptoId: 'id-sueldo_ordinario', valor: '4000', cantidad: null }],
    });
    await expect(casos.crear.ejecutar(operador, conValor, sinMontos)).rejects.toThrow(MontosSinPermiso);
  });

  it('quien no ve montos crea un puesto sin ellos y no ve el aviso del salario', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      secretaria({ salarioBase: null, unidadDelSalario: null }),
      sinMontos,
    );

    expect(creado.salarioBase).toBeNull();
    expect(creado.avisos.map(({ codigo }) => codigo)).not.toContain('puesto_bajo_minimo');
  });

  it('las listas y la ficha salen sin montos para quien no los ve', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      cortador({ conceptos: [{ conceptoId: 'id-destajo', valor: '35', cantidad: '2' }] }),
      conMontos,
    );

    const [lista] = await casos.listar.ejecutar(operador, sinMontos);
    const ficha = await casos.obtener.ejecutar(operador, creado.id, sinMontos);

    for (const visto of [lista!, ficha]) {
      expect(visto.salarioBase).toBeNull();
      expect(visto.unidadDelSalario).toBeNull();
      expect(visto.conceptos).toEqual([expect.objectContaining({ codigo: 'DESTAJO', valor: null, cantidad: null })]);
    }
    expect((await casos.obtener.ejecutar(operador, creado.id, conMontos)).salarioBase).toBe('110.00');
  });

  it('quien edita sin ver montos conserva el salario y los valores del puesto', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      cortador({ conceptos: [{ conceptoId: 'id-destajo', valor: '35', cantidad: null }] }),
      conMontos,
    );
    const cambio = cortador({
      salarioBase: null,
      unidadDelSalario: null,
      descripcion: 'Corta café',
      conceptos: [{ conceptoId: 'id-destajo', valor: null, cantidad: null }],
    });

    await casos.editar.ejecutar(operador, { puestoId: creado.id, solicitud: cambio, vista: sinMontos });

    const completo = await casos.obtener.ejecutar(operador, creado.id, conMontos);
    expect(completo).toMatchObject({ descripcion: 'Corta café', salarioBase: '110.00', unidadDelSalario: 'dia' });
    expect(completo.conceptos[0]?.valor).toBe('35.0000');
  });
});

describe('editar, inactivar y eliminar', () => {
  it('editar deja el antes y el después en la auditoría y no cambia si está activo', async () => {
    const creado = await casos.crear.ejecutar(operador, secretaria(), conMontos);
    await casos.inactivar.ejecutar(operador, { puestoId: creado.id, vista: conMontos });

    const cambiado = await casos.editar.ejecutar(operador, {
      puestoId: creado.id,
      solicitud: secretaria({ salarioBase: '4500.00' }),
      vista: conMontos,
    });

    expect(cambiado).toMatchObject({ salarioBase: '4500.00', activo: false });
    expect(casos.auditoria.acciones()).toEqual(['planilla.puestos:inactivar', 'planilla.puestos:corregir']);
    expect(casos.auditoria.entradas[1]?.anterior).toMatchObject({
      antes: { salarioBase: '4000.00' },
      despues: { salarioBase: '4500.00' },
    });
  });

  it('editar sin conceptos deja los que tiene; con conceptos los reemplaza', async () => {
    const creado = await casos.crear.ejecutar(operador, cortador(), conMontos);

    const igual = await casos.editar.ejecutar(operador, {
      puestoId: creado.id,
      solicitud: cortador(),
      vista: conMontos,
    });
    const otro = await casos.editar.ejecutar(operador, {
      puestoId: creado.id,
      solicitud: cortador({ conceptos: [{ conceptoId: 'id-comision', valor: '5', cantidad: null }] }),
      vista: conMontos,
    });

    expect(codigos(igual)).toEqual(['JORNAL', 'DESTAJO']);
    expect(codigos(otro)).toEqual(['COMISION']);
  });

  it('editar sin cambiar nada no deja nada en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, secretaria(), conMontos);

    await casos.editar.ejecutar(operador, { puestoId: creado.id, solicitud: secretaria(), vista: conMontos });

    expect(casos.auditoria.entradas).toEqual([]);
  });

  it('inactivar y reactivar quedan en la auditoría; repetirlo no', async () => {
    const creado = await casos.crear.ejecutar(operador, secretaria(), conMontos);
    const cambio = { puestoId: creado.id, vista: conMontos };

    const inactivo = await casos.inactivar.ejecutar(operador, cambio);
    await casos.inactivar.ejecutar(operador, cambio);
    const activo = await casos.reactivar.ejecutar(operador, cambio);

    expect([inactivo.activo, activo.activo]).toEqual([false, true]);
    expect(casos.auditoria.acciones()).toEqual(['planilla.puestos:inactivar', 'planilla.puestos:reactivar']);
    expect(casos.auditoria.entradas[0]?.anterior).toMatchObject({ salarioBase: '4000.00', activo: true });
  });

  it('eliminar deja el puesto completo en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, secretaria(), conMontos);

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(casos.auditoria.acciones()).toEqual(['planilla.puestos:eliminar']);
    expect(casos.auditoria.entradas[0]).toMatchObject({
      registroId: creado.id,
      anterior: { nombre: 'Secretaria', salarioBase: '4000.00' },
    });
    await expect(casos.obtener.ejecutar(operador, creado.id, conMontos)).rejects.toThrow(RecursoNoEncontrado);
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID(), conMontos)).rejects.toThrow(RecursoNoEncontrado);
    await expect(casos.eliminar.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });
});
