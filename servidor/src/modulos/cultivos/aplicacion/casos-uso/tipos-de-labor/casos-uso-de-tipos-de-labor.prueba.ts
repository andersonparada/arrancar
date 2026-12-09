import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { TipoDeLaborInvalido } from '../../../dominio/tipo-de-labor.js';
import { TiposDeLaborEnMemoria } from '../../../pruebas/dobles-de-tipos-de-labor.js';
import type { SolicitudDeTipoDeLabor } from '../../dto/tipo-de-labor.dto.js';
import { ActualizarTipoDeLabor } from './actualizar-tipo-de-labor.js';
import { CrearTipoDeLabor } from './crear-tipo-de-labor.js';
import { ListarTiposDeLabor } from './listar-tipos-de-labor.js';
import { ObtenerTipoDeLabor } from './obtener-tipo-de-labor.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeTipoDeLabor> = {}): SolicitudDeTipoDeLabor => ({
  nombre: 'Registro de prueba',
  rubroId: '00000000-0000-4000-8000-000000000001',
  aplicaInsumos: false,
  esCosecha: false,
  esTransformacion: false,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new TiposDeLaborEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarTiposDeLabor(dependencias, { ejecutar: async () => {} }),
    obtener: new ObtenerTipoDeLabor(dependencias),
    crear: new CrearTipoDeLabor(dependencias),
    actualizar: new ActualizarTipoDeLabor(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('tipos de labor', () => {
  it('registra un tipo de labor y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      tipoDeLaborId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(TipoDeLaborInvalido);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      tipoDeLaborId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['cultivos.tipos-de-labor:inactivar']);
  });
});
