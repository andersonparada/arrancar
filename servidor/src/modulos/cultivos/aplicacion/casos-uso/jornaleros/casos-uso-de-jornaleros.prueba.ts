import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { JornaleroInvalido } from '../../../dominio/jornalero.js';
import { TercerosEnMemoria } from '../../../pruebas/dobles-de-terceros.js';
import { JornalerosEnMemoria } from '../../../pruebas/dobles-de-jornaleros.js';
import type { SolicitudDeJornalero } from '../../dto/jornalero.dto.js';
import { ActualizarJornalero } from './actualizar-jornalero.js';
import { CrearJornalero } from './crear-jornalero.js';
import { EliminarJornalero } from './eliminar-jornalero.js';
import { JornaleroEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { ListarJornaleros } from './listar-jornaleros.js';
import { ObtenerJornalero } from './obtener-jornalero.js';

const operador = operadorDePrueba();
const TERCERO = randomUUID();

const solicitud = (cambios: Partial<SolicitudDeJornalero> = {}): SolicitudDeJornalero => ({
  nombre: 'Registro de prueba',
  dpi: '1234567890101',
  terceroId: null,
  afiliadoIgss: true,
  numeroDeAfiliacion: '12345',
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let registrosActuales: JornalerosEnMemoria;

function casosDeUso() {
  const registros = new JornalerosEnMemoria();
  registrosActuales = registros;
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    terceros: new TercerosEnMemoria([TERCERO]),
  };
  return {
    listar: new ListarJornaleros(dependencias),
    obtener: new ObtenerJornalero(dependencias),
    crear: new CrearJornalero(dependencias),
    actualizar: new ActualizarJornalero(dependencias),
    eliminar: new EliminarJornalero(dependencias),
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

  it('se elimina y deja su rastro en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    await expect(casos.obtener.ejecutar(operador, creado.id)).rejects.toThrow(RecursoNoEncontrado);
    expect(auditoria.acciones()).toEqual(['cultivos.jornaleros:eliminar']);
  });

  it('no se elimina si otros registros lo usan', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    registrosActuales.marcarEnUso(creado.id);

    await expect(casos.eliminar.ejecutar(operador, creado.id)).rejects.toThrow(JornaleroEnUso);

    expect(await casos.obtener.ejecutar(operador, creado.id)).toEqual(creado);
    expect(auditoria.acciones()).toEqual([]);
  });

  it('liga al jornalero con un tercero de la cuenta', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud({ terceroId: TERCERO }));

    expect(creado.terceroId).toBe(TERCERO);
  });

  it('no se liga a un tercero que no existe', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ terceroId: randomUUID() }));

    await expect(invalido).rejects.toThrow(RecursoNoEncontrado);
  });
});
