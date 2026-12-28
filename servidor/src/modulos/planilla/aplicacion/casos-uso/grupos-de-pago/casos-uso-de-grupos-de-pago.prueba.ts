import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { AnclaDelGrupoEnUso } from '../../../dominio/errores.js';
import { GrupoDePagoInvalido } from '../../../dominio/grupo-de-pago.js';
import { GruposDePagoEnMemoria } from '../../../pruebas/dobles-de-grupos-de-pago.js';
import type { SolicitudDeGrupoDePago } from '../../dto/grupo-de-pago.dto.js';
import { ActualizarGrupoDePago } from './actualizar-grupo-de-pago.js';
import { EliminarGrupoDePago } from './eliminar-grupo-de-pago.js';
import { CrearGrupoDePago } from './crear-grupo-de-pago.js';
import { ListarGruposDePago } from './listar-grupos-de-pago.js';
import { ObtenerGrupoDePago } from './obtener-grupo-de-pago.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeGrupoDePago> = {}): SolicitudDeGrupoDePago => ({
  codigo: 'GRUPO-1',
  nombre: 'Registro de prueba',
  periodicidad: 'mensual',
  fechaAncla: '2026-01-15',
  localidadId: null,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new GruposDePagoEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    accesos: { usuariosConAcceso: async () => [] },
  };
  return {
    registros,
    listar: new ListarGruposDePago(dependencias),
    obtener: new ObtenerGrupoDePago(dependencias),
    crear: new CrearGrupoDePago(dependencias),
    actualizar: new ActualizarGrupoDePago(dependencias),
    eliminar: new EliminarGrupoDePago(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('grupos de pago', () => {
  it('registra un grupo de pago y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      grupoDePagoId: creado.id,
      solicitud: solicitud({ codigo: 'CAMBIADO', nombre: 'Registro cambiado' }),
    });

    expect(cambiado.codigo).toBe('CAMBIADO');
  });

  it('con la semana ya usada no deja mover el día de descanso, pero sí cambiar lo demás', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    casos.registros.conSemanaUsada.add(creado.id);
    const cambiar = (cambios: Partial<SolicitudDeGrupoDePago>) =>
      casos.actualizar.ejecutar(operador, { grupoDePagoId: creado.id, solicitud: solicitud(cambios) });

    await expect(cambiar({ diaDeDescanso: 3 })).rejects.toThrow(AnclaDelGrupoEnUso);
    expect((await cambiar({ nombre: 'Otro nombre' })).nombre).toBe('Otro nombre');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Codigo"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ codigo: '  ' }));

    await expect(invalido).rejects.toThrow(GrupoDePagoInvalido);
  });

  it('pasa el código a mayúsculas y rechaza los espacios y los códigos largos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud({ codigo: 'cafe-2' }));

    expect(creado.codigo).toBe('CAFE-2');
    await expect(casos.crear.ejecutar(operador, solicitud({ codigo: 'con espacio' }))).rejects.toThrow(
      GrupoDePagoInvalido,
    );
    await expect(casos.crear.ejecutar(operador, solicitud({ codigo: 'A'.repeat(13) }))).rejects.toThrow(
      GrupoDePagoInvalido,
    );
  });

  it('guarda la localidad opcional', async () => {
    const localidadId = randomUUID();

    const creado = await casos.crear.ejecutar(operador, solicitud({ localidadId }));

    expect(creado.localidadId).toBe(localidadId);
  });

  it('se elimina y deja el rastro con el grupo como estaba', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(auditoria.acciones()).toEqual(['planilla.grupos-de-pago:eliminar']);
    await expect(casos.eliminar.ejecutar(operador, creado.id)).rejects.toThrow(RecursoNoEncontrado);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      grupoDePagoId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['planilla.grupos-de-pago:inactivar']);
  });
});
