import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RubroInvalido } from '../../../dominio/rubro.js';
import { RubrosEnMemoria } from '../../../pruebas/dobles-de-rubros.js';
import type { SolicitudDeRubro } from '../../dto/rubro.dto.js';
import { ActualizarRubro } from './actualizar-rubro.js';
import { CrearRubro } from './crear-rubro.js';
import { ListarRubros } from './listar-rubros.js';
import { ObtenerRubro } from './obtener-rubro.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeRubro> = {}): SolicitudDeRubro => ({
  nombre: 'Registro de prueba',
  grupo: 'Registro de prueba',
  orden: 7,
  mide: 'ingreso',
  mueveDinero: true,
  pagaIva: true,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let registros: RubrosEnMemoria;

function casosDeUso() {
  registros = new RubrosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarRubros(dependencias),
    obtener: new ObtenerRubro(dependencias),
    crear: new CrearRubro(dependencias),
    actualizar: new ActualizarRubro(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('rubros', () => {
  it('recorta el nombre y deja sin grupo lo que viene en blanco', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud({ nombre: ' Abonos ', grupo: '  ' }));

    expect(creado).toMatchObject({ nombre: 'Abonos', grupo: null });
  });

  it('registra un rubro y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      rubroId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('ya presupuestado no cambia lo que mide', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    registros.usados.add(creado.id);
    const cambio = { rubroId: creado.id, solicitud: solicitud({ mide: 'gasto' }) };

    await expect(casos.actualizar.ejecutar(operador, cambio)).rejects.toThrow('cambiar lo que mide');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(RubroInvalido);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      rubroId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['presupuestos.rubros:inactivar']);
  });
});
