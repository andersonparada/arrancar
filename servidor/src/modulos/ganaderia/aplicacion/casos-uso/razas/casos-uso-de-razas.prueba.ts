import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { EspecieNoHabilitada } from '../../../dominio/habilitacion-de-especies.js';
import { RazaInvalido } from '../../../dominio/raza.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import { RazasEnMemoria } from '../../../pruebas/dobles-de-razas.js';
import type { Especie } from '../../../dominio/especies.js';
import type { SolicitudDeRaza } from '../../dto/raza.dto.js';
import { ActualizarRaza } from './actualizar-raza.js';
import { CrearRaza } from './crear-raza.js';
import { EliminarRaza } from './eliminar-raza.js';
import { ListarRazas } from './listar-razas.js';
import { ObtenerRaza } from './obtener-raza.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeRaza> = {}): SolicitudDeRaza => ({
  nombre: 'Raza de prueba',
  especie: 'bovino',
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso(habilitadas?: Especie[]) {
  const registros = new RazasEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    configuracion: new ConfiguracionDeGanaderiaFija(habilitadas),
  };
  return {
    listar: new ListarRazas(dependencias),
    obtener: new ObtenerRaza(dependencias),
    crear: new CrearRaza(dependencias),
    actualizar: new ActualizarRaza(dependencias),
    eliminar: new EliminarRaza(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('razas', () => {
  it('la primera vez que se lista se siembran las razas de bovinos y búfalos; después la empresa manda', async () => {
    const primera = await casos.listar.ejecutar(operador);
    await casos.eliminar.ejecutar(operador, primera.find(({ nombre }) => nombre === 'Gyr')!.id);
    const despues = await casos.listar.ejecutar(operador);

    expect(primera.filter(({ especie }) => especie === 'bovino')).toHaveLength(12);
    expect(primera.filter(({ especie }) => especie === 'bubalino').map(({ nombre }) => nombre)).toEqual([
      'Cruzado',
      'Mediterráneo',
      'Murrah',
    ]);
    expect(despues).toHaveLength(primera.length - 1);
  });

  it('solo siembra las razas de las especies habilitadas', async () => {
    const soloBufalos = casosDeUso(['bubalino']);

    const lista = await soloBufalos.listar.ejecutar(operador);

    expect(new Set(lista.map(({ especie }) => especie))).toEqual(new Set(['bubalino']));
  });

  it('quien habilita otra especie después recibe las suyas, sin revivir las que borró', async () => {
    const registros = new RazasEnMemoria();
    const configuracion = new ConfiguracionDeGanaderiaFija(['bovino']);
    const dependencias = { unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), repositorio: registros, configuracion };
    const listar = new ListarRazas({ ...dependencias, consultas: registros });
    const eliminar = new EliminarRaza({ ...dependencias, consultas: registros, auditoria });
    for (const { id } of await listar.ejecutar(operador)) await eliminar.ejecutar(operador, id);

    configuracion.habilitadas = ['bovino', 'bubalino', 'porcino'];
    const lista = await listar.ejecutar(operador);

    expect(new Set(lista.map(({ especie }) => especie))).toEqual(new Set(['bubalino', 'porcino']));
    expect(lista.filter(({ especie }) => especie === 'porcino')).toHaveLength(7);
    expect(await listar.ejecutar(operador)).toHaveLength(lista.length);
  });

  it('la especie que la empresa ya llenó a mano no recibe la lista sugerida', async () => {
    const registros = new RazasEnMemoria();
    const configuracion = new ConfiguracionDeGanaderiaFija(['ovino']);
    const dependencias = { unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), repositorio: registros, configuracion };
    const comunes = { ...dependencias, consultas: registros, auditoria };
    await new CrearRaza(comunes).ejecutar(operador, solicitud({ especie: 'ovino', nombre: 'La de la casa' }));

    const lista = await new ListarRazas(comunes).ejecutar(operador);

    expect(lista.map(({ nombre }) => nombre)).toEqual(['La de la casa']);
  });

  it('registra una raza y la ve en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toContainEqual(creado);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      razaId: creado.id,
      solicitud: solicitud({ nombre: 'Raza cambiada' }),
    });

    expect(cambiado.nombre).toBe('Raza cambiada');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(RazaInvalido);
  });

  it('rechaza una especie que la empresa no maneja o que el sistema aún no sabe manejar', async () => {
    const soloBovinos = casosDeUso(['bovino']);

    await expect(soloBovinos.crear.ejecutar(operador, solicitud({ especie: 'bubalino' }))).rejects.toThrow(
      EspecieNoHabilitada,
    );
    await expect(casos.crear.ejecutar(operador, solicitud({ especie: 'porcino' }))).rejects.toThrow(
      EspecieNoHabilitada,
    );
  });

  it('solo se revisa la especie si cambia al editar', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambioDeEspecie = casos.actualizar.ejecutar(operador, {
      razaId: creado.id,
      solicitud: solicitud({ especie: 'ovino' }),
    });

    await expect(cambioDeEspecie).rejects.toThrow(EspecieNoHabilitada);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      razaId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['ganaderia.razas:inactivar']);
  });

  it('se elimina y queda en la auditoría con cómo estaba', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(auditoria.entradas).toEqual([
      { recurso: 'ganaderia.razas', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });
});
