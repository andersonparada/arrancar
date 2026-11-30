import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { AutorizacionDelLibroInvalido } from '../../../dominio/autorizacion-del-libro.js';
import { AutorizacionesDelLibroEnMemoria } from '../../../pruebas/dobles-de-autorizaciones-del-libro.js';
import type { SolicitudDeAutorizacionDelLibro } from '../../dto/autorizacion-del-libro.dto.js';
import { ActualizarAutorizacionDelLibro } from './actualizar-autorizacion-del-libro.js';
import { CrearAutorizacionDelLibro } from './crear-autorizacion-del-libro.js';
import { EliminarAutorizacionDelLibro } from './eliminar-autorizacion-del-libro.js';
import { ListarAutorizacionesDelLibro } from './listar-autorizaciones-del-libro.js';
import { ObtenerAutorizacionDelLibro } from './obtener-autorizacion-del-libro.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeAutorizacionDelLibro> = {}): SolicitudDeAutorizacionDelLibro => ({
  numeroDeAutorizacion: 'Registro de prueba',
  fechaDeAutorizacion: '2026-01-15',
  folioDesde: 7,
  folioHasta: 7,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new AutorizacionesDelLibroEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarAutorizacionesDelLibro(dependencias),
    obtener: new ObtenerAutorizacionDelLibro(dependencias),
    crear: new CrearAutorizacionDelLibro(dependencias),
    actualizar: new ActualizarAutorizacionDelLibro(dependencias),
    eliminar: new EliminarAutorizacionDelLibro(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('autorizaciones del libro', () => {
  it('registra una autorización del libro y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      autorizacionDelLibroId: creado.id,
      solicitud: solicitud({ numeroDeAutorizacion: 'Registro cambiado' }),
    });

    expect(cambiado.numeroDeAutorizacion).toBe('Registro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Número de autorización"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ numeroDeAutorizacion: '  ' }));

    await expect(invalido).rejects.toThrow(AutorizacionDelLibroInvalido);
  });

  it('no se registra con el folio inicial mayor que el final ni con folios menores que 1', async () => {
    const alReves = casos.crear.ejecutar(operador, solicitud({ folioDesde: 9, folioHasta: 3 }));
    const enCero = casos.crear.ejecutar(operador, solicitud({ folioDesde: 0, folioHasta: 3 }));

    await expect(alReves).rejects.toThrow(AutorizacionDelLibroInvalido);
    await expect(enCero).rejects.toThrow(AutorizacionDelLibroInvalido);
  });

  it('elimina una autorización del libro', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(auditoria.entradas).toEqual([
      { recurso: 'inventarios.autorizaciones-del-libro', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });
});
