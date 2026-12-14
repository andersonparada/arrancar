import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { LocalidadInactiva } from '../../../dominio/errores.js';
import { FiestaLocalInvalido } from '../../../dominio/fiesta-local.js';
import { FiestasLocalesEnMemoria } from '../../../pruebas/dobles-de-fiestas-locales.js';
import type { SolicitudDeFiestaLocal } from '../../dto/fiesta-local.dto.js';
import { ActualizarFiestaLocal } from './actualizar-fiesta-local.js';
import { CrearFiestaLocal } from './crear-fiesta-local.js';
import { EliminarFiestaLocal } from './eliminar-fiesta-local.js';
import { ListarFiestasLocales } from './listar-fiestas-locales.js';
import { ObtenerFiestaLocal } from './obtener-fiesta-local.js';

const operador = operadorDePrueba();
const LOCALIDAD = randomUUID();
const LOCALIDAD_INACTIVA = randomUUID();

const solicitud = (cambios: Partial<SolicitudDeFiestaLocal> = {}): SolicitudDeFiestaLocal => ({
  localidadId: LOCALIDAD,
  nombre: 'Feria de San Juan',
  repeticion: 'anual',
  mes: 6,
  dia: 24,
  fecha: null,
  medioDia: false,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new FiestasLocalesEnMemoria(
    new Map([
      [LOCALIDAD, true],
      [LOCALIDAD_INACTIVA, false],
    ]),
  );
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarFiestasLocales(dependencias),
    obtener: new ObtenerFiestaLocal(dependencias),
    crear: new CrearFiestaLocal(dependencias),
    actualizar: new ActualizarFiestaLocal(dependencias),
    eliminar: new EliminarFiestaLocal(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('fiestas locales', () => {
  it('registra una fiesta anual y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('registra una fiesta de una sola fecha', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      solicitud({ repeticion: 'unica', mes: null, dia: null, fecha: '2026-04-02' }),
    );

    expect(creado).toMatchObject({ repeticion: 'unica', fecha: '2026-04-02', mes: null, dia: null });
  });

  it('cambia sus datos y deja la corrección en la auditoría con el antes y el después', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      fiestaLocalId: creado.id,
      solicitud: solicitud({ nombre: 'Feria patronal', dia: 25 }),
    });

    expect(cambiado).toMatchObject({ nombre: 'Feria patronal', dia: 25 });
    expect(auditoria.acciones()).toEqual(['planilla.fiestas-locales:corregir']);
    expect(auditoria.entradas[0]!.anterior).toEqual({ antes: creado, despues: cambiado });
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin nombre', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(FiestaLocalInvalido);
  });

  it.each([
    ['una anual sin mes ni día', { mes: null, dia: null }],
    ['una anual con fecha', { fecha: '2026-06-24' }],
    ['una anual el 31 de abril', { mes: 4, dia: 31 }],
    ['una anual el 29 de febrero', { mes: 2, dia: 29 }],
    ['una de una fecha sin fecha', { repeticion: 'unica' as const, mes: null, dia: null }],
    ['una de una fecha con mes y día', { repeticion: 'unica' as const, fecha: '2026-06-24' }],
    ['una de una fecha que no existe', { repeticion: 'unica' as const, mes: null, dia: null, fecha: '2026-02-30' }],
  ])('rechaza %s', async (_caso, cambios) => {
    await expect(casos.crear.ejecutar(operador, solicitud(cambios))).rejects.toThrow(FiestaLocalInvalido);
  });

  it('no se registra en una localidad inactiva ni en una que no existe', async () => {
    await expect(casos.crear.ejecutar(operador, solicitud({ localidadId: LOCALIDAD_INACTIVA }))).rejects.toThrow(
      LocalidadInactiva,
    );
    await expect(casos.crear.ejecutar(operador, solicitud({ localidadId: randomUUID() }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });

  it('se inactiva sin perder sus datos y queda en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      fiestaLocalId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['planilla.fiestas-locales:inactivar']);
  });

  it('se elimina y queda en la auditoría con cómo estaba', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(auditoria.entradas).toEqual([
      { recurso: 'planilla.fiestas-locales', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });
});
