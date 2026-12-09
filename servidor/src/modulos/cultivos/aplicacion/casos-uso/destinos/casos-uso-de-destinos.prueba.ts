import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DestinoInvalido } from '../../../dominio/destino.js';
import { DestinosEnMemoria } from '../../../pruebas/dobles-de-destinos.js';
import type { SolicitudDeDestino } from '../../dto/destino.dto.js';
import { ActualizarDestino } from './actualizar-destino.js';
import { CrearDestino } from './crear-destino.js';
import { EliminarDestino } from './eliminar-destino.js';
import { DestinoEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { ListarDestinos } from './listar-destinos.js';
import { ObtenerDestino } from './obtener-destino.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeDestino> = {}): SolicitudDeDestino => ({
  nombre: 'Registro de prueba',
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let registrosActuales: DestinosEnMemoria;

function casosDeUso() {
  const registros = new DestinosEnMemoria();
  registrosActuales = registros;
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarDestinos(dependencias, { ejecutar: async () => {} }),
    obtener: new ObtenerDestino(dependencias),
    crear: new CrearDestino(dependencias),
    actualizar: new ActualizarDestino(dependencias),
    eliminar: new EliminarDestino(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('destinos', () => {
  it('registra un destino y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      destinoId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(DestinoInvalido);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      destinoId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['cultivos.destinos:inactivar']);
  });

  it('se elimina y deja su rastro en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    await expect(casos.obtener.ejecutar(operador, creado.id)).rejects.toThrow(RecursoNoEncontrado);
    expect(auditoria.acciones()).toEqual(['cultivos.destinos:eliminar']);
  });

  it('no se elimina si otros registros lo usan', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    registrosActuales.marcarEnUso(creado.id);

    await expect(casos.eliminar.ejecutar(operador, creado.id)).rejects.toThrow(DestinoEnUso);

    expect(await casos.obtener.ejecutar(operador, creado.id)).toEqual(creado);
    expect(auditoria.acciones()).toEqual([]);
  });
});
