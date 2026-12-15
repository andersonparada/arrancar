import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DocumentosEnMemoria } from '../../../../core/compartido/pruebas/documentos-en-memoria.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { FierroInvalido } from '../../../dominio/fierro.js';
import { FierrosEnMemoria } from '../../../pruebas/dobles-de-fierros.js';
import type { SolicitudDeFierro } from '../../dto/fierro.dto.js';
import { ActualizarFierro } from './actualizar-fierro.js';
import { CrearFierro } from './crear-fierro.js';
import { EliminarFierro } from './eliminar-fierro.js';
import { ListarFierros } from './listar-fierros.js';
import { ObtenerFierro } from './obtener-fierro.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeFierro> = {}): SolicitudDeFierro => ({
  nombre: 'Fierro de prueba',
  numeroDeRegistro: 'REG-1',
  fechaDeRegistro: '2026-01-15',
  registradoEn: 'MAGA',
  titular: 'Don Pedro',
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new FierrosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    reloj: new RelojFijo('2026-09-29'),
    documentos: new DocumentosEnMemoria(),
  };
  return {
    listar: new ListarFierros(dependencias),
    obtener: new ObtenerFierro(dependencias),
    crear: new CrearFierro(dependencias),
    actualizar: new ActualizarFierro(dependencias),
    eliminar: new EliminarFierro(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('fierros', () => {
  it('registra un fierro y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      fierroId: creado.id,
      solicitud: solicitud({ nombre: 'Fierro cambiado', numeroDeRegistro: 'REG-2' }),
    });

    expect(cambiado.nombre).toBe('Fierro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(FierroInvalido);
  });

  it('la fecha de registro no puede ser futura, ni al registrar ni al cambiar', async () => {
    const futuro = solicitud({ fechaDeRegistro: '2026-09-30' });
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await expect(casos.crear.ejecutar(operador, futuro)).rejects.toThrow(FechaFutura);
    await expect(casos.actualizar.ejecutar(operador, { fierroId: creado.id, solicitud: futuro })).rejects.toThrow(
      FechaFutura,
    );
    expect(
      (await casos.crear.ejecutar(operador, solicitud({ nombre: 'Hoy', fechaDeRegistro: '2026-09-29' }))).id,
    ).toBeTruthy();
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      fierroId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['ganaderia.fierros:inactivar']);
  });

  it('se elimina y queda en la auditoría con cómo estaba', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(auditoria.entradas).toEqual([
      { recurso: 'ganaderia.fierros', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });
});
