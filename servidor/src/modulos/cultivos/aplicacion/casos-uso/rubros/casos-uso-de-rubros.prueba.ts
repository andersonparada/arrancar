import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RubroInvalido } from '../../../dominio/rubro.js';
import { RubrosEnMemoria } from '../../../pruebas/dobles-de-rubros.js';
import type { SolicitudDeRubro } from '../../dto/rubro.dto.js';
import { ActualizarRubro } from './actualizar-rubro.js';
import { CrearRubro } from './crear-rubro.js';
import { EliminarRubro } from './eliminar-rubro.js';
import { RubroEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { ListarRubros } from './listar-rubros.js';
import { ObtenerRubro } from './obtener-rubro.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeRubro> = {}): SolicitudDeRubro => ({
  nombre: 'Registro de prueba',
  orden: 7,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let registrosActuales: RubrosEnMemoria;

function casosDeUso() {
  const registros = new RubrosEnMemoria();
  registrosActuales = registros;
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarRubros(dependencias, { ejecutar: async () => {} }),
    obtener: new ObtenerRubro(dependencias),
    crear: new CrearRubro(dependencias),
    actualizar: new ActualizarRubro(dependencias),
    eliminar: new EliminarRubro(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('rubros', () => {
  it('registra un rubro y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      rubroId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(RubroInvalido);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      rubroId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['cultivos.rubros:inactivar']);
  });

  it('se elimina y deja su rastro en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    await expect(casos.obtener.ejecutar(operador, creado.id)).rejects.toThrow(RecursoNoEncontrado);
    expect(auditoria.acciones()).toEqual(['cultivos.rubros:eliminar']);
  });

  it('no se elimina si otros registros lo usan', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    registrosActuales.marcarEnUso(creado.id);

    await expect(casos.eliminar.ejecutar(operador, creado.id)).rejects.toThrow(RubroEnUso);

    expect(await casos.obtener.ejecutar(operador, creado.id)).toEqual(creado);
    expect(auditoria.acciones()).toEqual([]);
  });
});
