import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ConceptoDeCajaInvalido } from '../../../dominio/concepto-de-caja.js';
import { ConceptosDeCajaEnMemoria } from '../../../pruebas/dobles-de-conceptos-de-caja.js';
import type { SolicitudDeConceptoDeCaja } from '../../dto/concepto-de-caja.dto.js';
import { ActualizarConceptoDeCaja } from './actualizar-concepto-de-caja.js';
import { CrearConceptoDeCaja } from './crear-concepto-de-caja.js';
import { EliminarConceptoDeCaja } from './eliminar-concepto-de-caja.js';
import { ListarConceptosDeCaja } from './listar-conceptos-de-caja.js';
import { ObtenerConceptoDeCaja } from './obtener-concepto-de-caja.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeConceptoDeCaja> = {}): SolicitudDeConceptoDeCaja => ({
  nombre: 'Registro de prueba',
  tipo: 'ingreso',
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new ConceptosDeCajaEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarConceptosDeCaja(dependencias),
    obtener: new ObtenerConceptoDeCaja(dependencias),
    crear: new CrearConceptoDeCaja(dependencias),
    actualizar: new ActualizarConceptoDeCaja(dependencias),
    eliminar: new EliminarConceptoDeCaja(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('conceptos de caja', () => {
  it('registra un concepto de caja y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toContainEqual(creado);
  });

  it('siembra la lista inicial una sola vez, sin rubro', async () => {
    await casos.listar.ejecutar(operador);
    const lista = await casos.listar.ejecutar(operador);

    expect(lista.map((concepto) => concepto.nombre)).toEqual([
      'Compras menores',
      'Otros',
      'Otros ingresos',
      'Servicios',
    ]);
  });

  it('no siembra de nuevo si la empresa ya tiene los suyos', async () => {
    await casos.crear.ejecutar(operador, solicitud());
    await casos.listar.ejecutar(operador);

    expect((await casos.listar.ejecutar(operador)).length).toBe(5);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      conceptoDeCajaId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(ConceptoDeCajaInvalido);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      conceptoDeCajaId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.conceptos-de-caja:inactivar']);
  });

  it('elimina uno y queda en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).not.toContainEqual(creado);
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.conceptos-de-caja:eliminar']);
  });
});
