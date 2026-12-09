import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CultivoInvalido } from '../../../dominio/cultivo.js';
import { CultivosEnMemoria } from '../../../pruebas/dobles-de-cultivos.js';
import type { SolicitudDeCultivo } from '../../dto/cultivo.dto.js';
import { ActualizarCultivo } from './actualizar-cultivo.js';
import { CrearCultivo } from './crear-cultivo.js';
import { EliminarCultivo } from './eliminar-cultivo.js';
import { ClaseDeCultivoEnUso, CultivoEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { ListarCultivos } from './listar-cultivos.js';
import { ObtenerCultivo } from './obtener-cultivo.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeCultivo> = {}): SolicitudDeCultivo => ({
  nombre: 'Registro de prueba',
  clase: 'permanente',
  nombreCientifico: 'Registro de prueba',
  tratamientoDeSiembra: 'plantacion',
  diasDeCiclo: 7,
  mesesDeFormacion: 7,
  diasAPrimeraCosecha: 7,
  vidaProductivaMeses: 7,
  unidadDeRendimiento: 'Registro de prueba',
  rendimientoEsperado: '12.50',
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let registrosActuales: CultivosEnMemoria;

function casosDeUso() {
  const registros = new CultivosEnMemoria();
  registrosActuales = registros;
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarCultivos(dependencias, { ejecutar: async () => {} }),
    obtener: new ObtenerCultivo(dependencias),
    crear: new CrearCultivo(dependencias),
    actualizar: new ActualizarCultivo(dependencias),
    eliminar: new EliminarCultivo(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('cultivos', () => {
  it('registra un cultivo y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      cultivoId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(CultivoInvalido);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      cultivoId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['cultivos.cultivos:inactivar']);
  });

  it('se elimina y deja su rastro en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    await expect(casos.obtener.ejecutar(operador, creado.id)).rejects.toThrow(RecursoNoEncontrado);
    expect(auditoria.acciones()).toEqual(['cultivos.cultivos:eliminar']);
  });

  it('no se elimina si otros registros lo usan', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    registrosActuales.marcarEnUso(creado.id);

    await expect(casos.eliminar.ejecutar(operador, creado.id)).rejects.toThrow(CultivoEnUso);

    expect(await casos.obtener.ejecutar(operador, creado.id)).toEqual(creado);
    expect(auditoria.acciones()).toEqual([]);
  });

  it('con ciclos o plantaciones no cambia la clase ni el tratamiento, pero sí sus otros datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    registrosActuales.marcarEnUso(creado.id);
    const cambio = (s: SolicitudDeCultivo) =>
      casos.actualizar.ejecutar(operador, { cultivoId: creado.id, solicitud: s });

    const renombrado = await cambio(solicitud({ nombre: 'Otro nombre' }));

    expect(renombrado.nombre).toBe('Otro nombre');
    await expect(cambio(solicitud({ tratamientoDeSiembra: 'ciclo_productivo' }))).rejects.toThrow(ClaseDeCultivoEnUso);
    await expect(
      cambio(
        solicitud({
          clase: 'anual',
          tratamientoDeSiembra: null,
          mesesDeFormacion: null,
          diasAPrimeraCosecha: null,
          vidaProductivaMeses: null,
        }),
      ),
    ).rejects.toThrow(ClaseDeCultivoEnUso);
  });
});
