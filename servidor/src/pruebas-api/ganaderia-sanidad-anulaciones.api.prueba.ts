import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  AyudantesDeSanidad,
  RUTA_DE_ANIMALES,
  RUTA_DE_APLICACIONES,
  auditadas,
} from './soporte/ayudantes-de-sanidad.js';
import {
  MODULOS_CON_INVENTARIO,
  existenciaDe,
  prepararBodegaConExistencia,
  type BodegaConExistencia,
} from './soporte/ayudantes-de-descarga.js';

const RUTA = RUTA_DE_APLICACIONES;
const ANIMALES = RUTA_DE_ANIMALES;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let s: AyudantesDeSanidad;
let bodega: BodegaConExistencia;
let productoConArticuloId: string;

const nuevoAnimal = (cambios: Record<string, unknown> = {}) => s.nuevoAnimal(cambios);
const aplicacion = (animalId: string, cambios: Record<string, unknown> = {}) => s.aplicacion(animalId, cambios);
const aplicar = (animalId: string, cambios: Record<string, unknown> = {}) => s.aplicar(animalId, cambios);

beforeAll(async () => {
  const modulos = MODULOS_CON_INVENTARIO;
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'SanidadB', usuario: 'propietariosanidadb', modulos });
  bodega = await prepararBodegaConExistencia(cuenta);
  s = new AyudantesDeSanidad(cuenta, await crearLocalidadDePrueba(cuenta.propietario, 'SAN-2'));
  s.productoId = await s.crearProducto({ nombre: 'Ivermectina' });
  productoConArticuloId = await s.crearProducto({ nombre: 'Con artículo', articuloId: bodega.articuloId });
});

describe('eliminar y anular aplicaciones por API', () => {
  it('eliminar una sin descarga deja la auditoría y pide su permiso', async () => {
    const animalId = await nuevoAnimal();
    const id = await aplicar(animalId);
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'SoloVer',
      apellidos: 'Sanidad',
      permisos: ['ganaderia.sanidad.ver'],
    });

    expect((await lector.delete(`${RUTA}/${id}`)).estado).toBe(403);
    expect((await lector.post(RUTA, aplicacion(animalId))).estado).toBe(403);
    expect((await lector.post(`${RUTA}/${id}/anulacion`, { motivo: 'Se equivocó' })).estado).toBe(403);
    expect((await cuenta.propietario.delete(`${RUTA}/${id}`)).estado).toBe(204);

    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect(await auditadas('ganaderia.sanidad', 'eliminar', id)).toHaveLength(1);
  });

  it('una sin descarga no se anula; una con descarga se anula con auditoría, devuelve el inventario y no se elimina', async () => {
    const animalId = await nuevoAnimal();
    const sinDescarga = await aplicar(animalId);
    const id = await aplicar(animalId, {
      productoId: productoConArticuloId,
      descarga: { bodegaId: bodega.bodegaId, cantidad: '4' },
    });
    const motivo = { motivo: 'Se aplicó a otra vaca' };
    const antes = await existenciaDe(cuenta, bodega.articuloId);

    const rechazada = await cuenta.propietario.post(`${RUTA}/${sinDescarga}/anulacion`, motivo);
    const corto = await cuenta.propietario.post(`${RUTA}/${id}/anulacion`, { motivo: 'no' });
    const eliminar = await cuenta.propietario.delete(`${RUTA}/${id}`);
    const anulada = await cuenta.propietario.post(`${RUTA}/${id}/anulacion`, motivo);
    const repetida = await cuenta.propietario.post(`${RUTA}/${id}/anulacion`, motivo);
    const sanidad = await cuenta.propietario.get(`${ANIMALES}/${animalId}/sanidad`);

    expect(rechazada.cuerpo.error.codigo).toBe('aplicacion_sin_descarga');
    expect(corto.estado).toBe(400);
    expect(eliminar.cuerpo.error.codigo).toBe('aplicacion_con_descarga');
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', motivoDeAnulacion: motivo.motivo });
    expect(repetida.cuerpo.error.codigo).toBe('cambio_sin_efecto');
    expect(sanidad.cuerpo).toMatchObject({ retiroDeCarneHasta: '2026-10-29' });
    expect(Number(await existenciaDe(cuenta, bodega.articuloId))).toBe(Number(antes) + 4);
    expect(await auditadas('ganaderia.sanidad', 'anular', id)).toHaveLength(1);
  });

  it('la aplicación solo puede cambiar las columnas de su anulación', async () => {
    const filas = await comoPropietario(
      `select has_column_privilege('arrancar_app', 'ganaderia.aplicaciones', 'fecha', 'update') as fecha,
              has_column_privilege('arrancar_app', 'ganaderia.aplicaciones', 'estado', 'update') as estado`,
      [],
    );

    expect(filas[0]).toEqual({ fecha: false, estado: true });
  });
});

describe('lo que une la sanidad con otros recursos', () => {
  it('un animal con aplicaciones ya no se elimina ni cambia su fecha de alta', async () => {
    const animalId = await nuevoAnimal();
    await aplicar(animalId);

    const eliminar = await cuenta.propietario.delete(`${ANIMALES}/${animalId}`);
    const edicion = { especie: 'bovino', sexo: 'hembra', categoria: 'vaca', fechaDeAlta: '2026-08-15' };
    const editar = await cuenta.propietario.put(`${ANIMALES}/${animalId}`, edicion);

    expect(eliminar.cuerpo.error.codigo).toBe('animal_con_historia');
    expect(editar.cuerpo.error.codigo).toBe('animal_con_historia');
  });

  it('un producto con aplicaciones no se elimina: se inactiva', async () => {
    const usado = await s.crearProducto({ nombre: 'Usado en aplicaciones' });
    await aplicar(await nuevoAnimal(), { productoId: usado });

    const eliminar = await cuenta.propietario.delete(`/api/ganaderia/productos-sanitarios/${usado}`);

    expect(eliminar.estado).toBe(409);
    expect(eliminar.cuerpo.error.mensaje).toContain('aplicaciones');
  });

  it('eliminar una jornada lleva sus aplicaciones con su auditoría y exige el permiso de eliminarlas', async () => {
    const encargado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'SoloJornadas',
      apellidos: 'Sanidad',
      permisos: [
        'ganaderia.jornadas.ver',
        'ganaderia.jornadas.crear',
        'ganaderia.jornadas.eliminar',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const suya = await crearLocalidadDePrueba(encargado, 'SAN-J');
    const datos = { fecha: '2026-10-01', localidadId: suya, actividad: 'sanidad', responsable: 'Don Pedro' };
    const jornadaId = (await encargado.post('/api/ganaderia/jornadas', datos)).cuerpo.id as string;
    const id = await aplicar(await nuevoAnimal({ localidadId: suya }), { jornadaId });

    expect((await encargado.delete(`/api/ganaderia/jornadas/${jornadaId}`)).estado).toBe(403);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(200);
    expect((await cuenta.propietario.delete(`/api/ganaderia/jornadas/${jornadaId}`)).estado).toBe(204);

    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect(await auditadas('ganaderia.sanidad', 'eliminar', id)).toHaveLength(1);
    expect(await auditadas('ganaderia.jornadas', 'eliminar', jornadaId)).toHaveLength(1);
  });

  it('forzar un retiro queda como recurso de auditoría permanente', async () => {
    const filas = await comoPropietario(
      `select 1 from core.recursos_de_auditoria_permanente where recurso = 'ganaderia.retiros'`,
      [],
    );

    expect(filas).toHaveLength(1);
  });
});
