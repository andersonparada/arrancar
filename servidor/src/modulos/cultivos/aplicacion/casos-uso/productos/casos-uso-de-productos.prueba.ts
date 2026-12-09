import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { ArticuloDeProducto, DatosDeProducto } from '../../../dominio/productos-de-cultivo.js';
import { ProductosDeCultivoEnMemoria } from '../../../pruebas/dobles-de-productos-de-cultivo.js';
import { AgregarProductoDeCultivo } from './agregar-producto-de-cultivo.js';
import { GuardarProductosDeCultivo } from './guardar-productos-de-cultivo.js';
import { ListarProductosDeCultivo } from './listar-productos-de-cultivo.js';

const operador = operadorDePrueba();
const cultivoId = randomUUID();
const destinoId = randomUUID();
const otroDestinoId = randomUUID();

const articulo = (id: string): ArticuloDeProducto => ({
  id,
  nombre: `Artículo ${id}`,
  activo: true,
  tipoDeInventario: 'producto_terminado',
  unidadBaseId: 'libra',
  manejaLotes: true,
});

const producto = (articuloId: string, cambios: Partial<DatosDeProducto> = {}): DatosDeProducto => ({
  articuloId,
  destinoId: null,
  papel: 'principal',
  precioDeReferencia: null,
  costosDeVentaEstimados: null,
  cuentaEnProduccion: true,
  mermaNormalPct: null,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let casos: ReturnType<typeof casosDeUso>;

function casosDeUso() {
  const registros = new ProductosDeCultivoEnMemoria(
    [cultivoId],
    [articulo('a'), articulo('b')],
    [destinoId, otroDestinoId],
  );
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    catalogo: registros,
    auditoria,
  };
  const listar = new ListarProductosDeCultivo(dependencias);
  const guardar = new GuardarProductosDeCultivo(dependencias);
  return { listar, guardar, agregar: new AgregarProductoDeCultivo(guardar, (o, id) => listar.ejecutar(o, id)) };
}

const guardar = (productos: DatosDeProducto[], id = cultivoId) =>
  casos.guardar.ejecutar(operador, { cultivoId: id, solicitud: { productos } });

beforeEach(() => {
  casos = casosDeUso();
});

describe('productos de un cultivo', () => {
  it('guarda la lista y se ve al listar', async () => {
    const guardados = await guardar([producto('a')]);

    expect(await casos.listar.ejecutar(operador, cultivoId)).toEqual(guardados);
    expect(guardados[0]?.articuloNombre).toBe('Artículo a');
  });

  it('la primera vez no deja rastro: solo corregir lo que ya existía lo deja', async () => {
    await guardar([producto('a')]);

    expect(auditoria.entradas).toEqual([]);
  });

  it('cambiar el precio de un coproducto deja constancia con el antes y el después', async () => {
    await guardar([producto('a'), producto('b', { papel: 'coproducto', precioDeReferencia: '2' })]);

    await guardar([producto('a'), producto('b', { papel: 'coproducto', precioDeReferencia: '3' })]);

    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      accion: 'corregir',
      recurso: 'cultivos.cultivos',
      registroId: cultivoId,
    });
  });

  it('guardar lo mismo no deja constancia', async () => {
    await guardar([producto('a')]);
    await guardar([producto('a')]);

    expect(auditoria.entradas).toEqual([]);
  });

  it('un cultivo que no existe responde que no existe', async () => {
    await expect(guardar([producto('a')], randomUUID())).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('un destino ajeno responde que no existe', async () => {
    await expect(guardar([producto('a', { destinoId: randomUUID() })])).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('admite el mismo artículo en destinos distintos', async () => {
    const guardados = await guardar([producto('a', { destinoId: otroDestinoId }), producto('a', { destinoId })]);

    expect(guardados).toHaveLength(2);
  });

  it('el Excel suma cada fila a los productos que el cultivo ya tiene', async () => {
    await casos.agregar.ejecutar(operador, { cultivoId, ...producto('a') });
    const lista = await casos.agregar.ejecutar(operador, {
      cultivoId,
      ...producto('b', { papel: 'coproducto', precioDeReferencia: '2', cuentaEnProduccion: false }),
    });

    expect(lista.map((p) => p.articuloId)).toEqual(['a', 'b']);
    expect(auditoria.entradas.map((e) => e.accion)).toEqual(['corregir']);
  });
});
