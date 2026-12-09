import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { JornaleroInvalido } from '../../../dominio/jornalero.js';
import { JornalerosEnMemoria } from '../../../pruebas/dobles-de-jornaleros.js';
import type { SolicitudDeJornalero } from '../../dto/jornalero.dto.js';
import { ActualizarJornalero } from './actualizar-jornalero.js';
import { CrearJornalero } from './crear-jornalero.js';
import { ListarJornaleros } from './listar-jornaleros.js';
import { ObtenerJornalero } from './obtener-jornalero.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeJornalero> = {}): SolicitudDeJornalero => ({
  nombre: 'Registro de prueba',
  dpi: '1234567890101',
  afiliadoIgss: true,
  numeroDeAfiliacion: '12345',
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new JornalerosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarJornaleros(dependencias),
    obtener: new ObtenerJornalero(dependencias),
    crear: new CrearJornalero(dependencias),
    actualizar: new ActualizarJornalero(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('jornaleros', () => {
  it('registra un jornalero y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      jornaleroId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado', dpi: '0000000002217' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(JornaleroInvalido);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      jornaleroId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['cultivos.jornaleros:inactivar']);
  });
});
