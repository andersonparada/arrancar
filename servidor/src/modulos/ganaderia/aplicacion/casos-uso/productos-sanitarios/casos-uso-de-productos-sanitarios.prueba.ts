import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ProductoSanitarioInvalido } from '../../../dominio/producto-sanitario.js';
import { ArticulosDeInventariosEnMemoria } from '../../../pruebas/dobles-de-ganaderia.js';
import { ProductosSanitariosEnMemoria } from '../../../pruebas/dobles-de-productos-sanitarios.js';
import type { SolicitudDeProductoSanitario } from '../../dto/producto-sanitario.dto.js';
import { ActualizarProductoSanitario } from './actualizar-producto-sanitario.js';
import { CrearProductoSanitario } from './crear-producto-sanitario.js';
import { EliminarProductoSanitario } from './eliminar-producto-sanitario.js';
import { ListarProductosSanitarios } from './listar-productos-sanitarios.js';
import { ObtenerProductoSanitario } from './obtener-producto-sanitario.js';

const operador = operadorDePrueba();
const ARTICULO = { id: randomUUID(), codigo: 'VAC-1', nombre: 'Vacuna triple' };

const solicitud = (cambios: Partial<SolicitudDeProductoSanitario> = {}): SolicitudDeProductoSanitario => ({
  nombre: 'Vacuna aftosa',
  tipo: 'vacuna',
  principioActivo: 'Virus inactivado',
  diasDeRetiroDeLeche: 0,
  diasDeRetiroDeCarne: 21,
  dosisSugerida: '2.000',
  unidadDeDosis: 'ml',
  articuloId: null,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new ProductosSanitariosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    articulos: new ArticulosDeInventariosEnMemoria([ARTICULO]),
  };
  return {
    listar: new ListarProductosSanitarios(dependencias),
    obtener: new ObtenerProductoSanitario(dependencias),
    crear: new CrearProductoSanitario(dependencias),
    actualizar: new ActualizarProductoSanitario(dependencias),
    eliminar: new EliminarProductoSanitario(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('productos sanitarios', () => {
  it('registra un producto y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      productoSanitarioId: creado.id,
      solicitud: solicitud({ nombre: 'Vacuna cambiada', diasDeRetiroDeCarne: 30 }),
    });

    expect(cambiado).toMatchObject({ nombre: 'Vacuna cambiada', diasDeRetiroDeCarne: 30 });
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(ProductoSanitarioInvalido);
  });

  it.each([-1, 366, 1.5])('los días de retiro (%s) van de 0 a 365 y enteros', async (dias) => {
    await expect(casos.crear.ejecutar(operador, solicitud({ diasDeRetiroDeLeche: dias }))).rejects.toThrow(
      ProductoSanitarioInvalido,
    );
    await expect(casos.crear.ejecutar(operador, solicitud({ diasDeRetiroDeCarne: dias }))).rejects.toThrow(
      ProductoSanitarioInvalido,
    );
  });

  it('la dosis sugerida va con su unidad y es mayor que cero', async () => {
    const sinUnidad = solicitud({ unidadDeDosis: null });
    const sinDosis = solicitud({ dosisSugerida: null });
    const enCero = solicitud({ dosisSugerida: '0.000' });

    for (const invalida of [sinUnidad, sinDosis, enCero])
      await expect(casos.crear.ejecutar(operador, invalida)).rejects.toThrow(ProductoSanitarioInvalido);
    const sinNinguna = await casos.crear.ejecutar(operador, solicitud({ dosisSugerida: null, unidadDeDosis: null }));
    expect(sinNinguna.dosisSugerida).toBeNull();
  });

  it('solo se liga a un artículo que la empresa ve', async () => {
    const ligado = await casos.crear.ejecutar(operador, solicitud({ articuloId: ARTICULO.id }));

    expect(ligado.articuloId).toBe(ARTICULO.id);
    await expect(casos.crear.ejecutar(operador, solicitud({ articuloId: randomUUID() }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(
      casos.actualizar.ejecutar(operador, {
        productoSanitarioId: ligado.id,
        solicitud: solicitud({ articuloId: randomUUID() }),
      }),
    ).rejects.toThrow(RecursoNoEncontrado);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      productoSanitarioId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['ganaderia.productos-sanitarios:inactivar']);
  });

  it('se elimina y queda en la auditoría con cómo estaba', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(auditoria.entradas).toEqual([
      { recurso: 'ganaderia.productos-sanitarios', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });
});
