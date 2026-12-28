import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  InstalacionConHistoria,
  InstalacionConLotesAbiertos,
  InstalacionInvalida,
} from '../../../dominio/errores-de-instalaciones.js';
import { CAPACIDAD_MAXIMA } from '../../../dominio/instalacion.js';
import { LocalidadesDePrueba } from '../../../pruebas/dobles-de-lotes.js';
import { InstalacionesEnMemoria } from '../../../pruebas/dobles-de-instalaciones.js';
import type { SolicitudDeInstalacion } from '../../dto/instalacion.dto.js';
import { ActualizarInstalacion } from './actualizar-instalacion.js';
import { CrearInstalacion } from './crear-instalacion.js';
import { EliminarInstalacion } from './eliminar-instalacion.js';
import { ListarInstalaciones } from './listar-instalaciones.js';
import { ObtenerInstalacion } from './obtener-instalacion.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeInstalacion> = {}): SolicitudDeInstalacion => ({
  localidadId: 'finca',
  nombre: 'Registro de prueba',
  tipo: 'galpon',
  capacidad: 7,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new InstalacionesEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    localidades: new LocalidadesDePrueba(),
  };
  return {
    registros,
    listar: new ListarInstalaciones(dependencias),
    obtener: new ObtenerInstalacion(dependencias),
    crear: new CrearInstalacion(dependencias),
    actualizar: new ActualizarInstalacion(dependencias),
    eliminar: new EliminarInstalacion(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('instalaciones', () => {
  it('registra una instalación y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      instalacionId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('no se registra en una finca que no se ve', async () => {
    const ajena = casos.crear.ejecutar(operador, solicitud({ localidadId: 'ajena' }));

    await expect(ajena).rejects.toThrow(RecursoNoEncontrado);
  });

  it('con lotes abiertos no se elimina ni cambia de finca, pero se inactiva', async () => {
    const { id } = await casos.crear.ejecutar(operador, solicitud());
    casos.registros.usos.set(id, { lotes: 2, abiertos: 1 });
    const cambiar = (cambios: Partial<SolicitudDeInstalacion>) =>
      casos.actualizar.ejecutar(operador, { instalacionId: id, solicitud: solicitud(cambios) });

    await expect(casos.eliminar.ejecutar(operador, id)).rejects.toThrow(InstalacionConLotesAbiertos);
    await expect(cambiar({ localidadId: 'otra-finca' })).rejects.toThrow(InstalacionConLotesAbiertos);
    expect((await cambiar({ activo: false })).activo).toBe(false);
  });

  it('la que usó un lote cerrado no se elimina', async () => {
    const { id } = await casos.crear.ejecutar(operador, solicitud());
    casos.registros.usos.set(id, { lotes: 1, abiertos: 0 });

    await expect(casos.eliminar.ejecutar(operador, id)).rejects.toThrow(InstalacionConHistoria);
  });

  it('sin lotes se elimina y queda en la auditoría', async () => {
    const { id } = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, id);

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(auditoria.acciones()).toEqual(['ganaderia.instalaciones:eliminar']);
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(InstalacionInvalida);
  });

  it('la capacidad tiene un máximo', async () => {
    const crear = (capacidad: number) => casos.crear.ejecutar(operador, solicitud({ capacidad }));

    await expect(crear(CAPACIDAD_MAXIMA + 1)).rejects.toThrow(InstalacionInvalida);
    expect((await crear(CAPACIDAD_MAXIMA)).capacidad).toBe(CAPACIDAD_MAXIMA);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      instalacionId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['ganaderia.instalaciones:inactivar']);
  });
});
