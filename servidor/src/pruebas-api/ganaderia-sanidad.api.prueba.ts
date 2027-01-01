import { beforeAll, describe, expect, it } from 'vitest';
import { sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { AyudantesDeSanidad, RUTA_DE_ANIMALES, RUTA_DE_APLICACIONES } from './soporte/ayudantes-de-sanidad.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const RUTA = RUTA_DE_APLICACIONES;
const ANIMALES = RUTA_DE_ANIMALES;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let s: AyudantesDeSanidad;
let productoInactivoId: string;
const AYER = sumarDias(hoyEnGuatemala(), -1);

const nuevoAnimal = (cambios: Record<string, unknown> = {}) => s.nuevoAnimal(cambios);
const aplicacion = (animalId: string, cambios: Record<string, unknown> = {}) => s.aplicacion(animalId, cambios);
const aplicar = (animalId: string, cambios: Record<string, unknown> = {}) => s.aplicar(animalId, cambios);
const abrirJornada = () => s.abrirJornada();

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Sanidad', usuario: 'propietariosanidad', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajenasan', modulos });
  s = new AyudantesDeSanidad(cuenta, await crearLocalidadDePrueba(cuenta.propietario, 'SAN-1'));
  s.productoId = await s.crearProducto({ nombre: 'Ivermectina' });
  productoInactivoId = await s.crearProducto({ nombre: 'Producto viejo', activo: false });
});

describe('aplicaciones por API', () => {
  it('se registran con los retiros del producto y salen en la sanidad del animal', async () => {
    const animalId = await nuevoAnimal();
    const creada = await cuenta.propietario.post(
      RUTA,
      aplicacion(animalId, { dosis: '5', unidadDeDosis: 'ml', via: 'subcutanea', motivo: 'Garrapatas' }),
    );
    await aplicar(animalId, { fecha: '2026-10-05', diasDeRetiroDeCarne: 10, diasDeRetiroDeLeche: 0 });

    const sanidad = await cuenta.propietario.get(`${ANIMALES}/${animalId}/sanidad`);
    const lista = await cuenta.propietario.get(`${RUTA}?animalId=${animalId}`);

    expect(creada.estado).toBe(201);
    expect(creada.cuerpo).toMatchObject({
      repetido: false,
      aplicacion: {
        animalId,
        productoNombre: 'Ivermectina',
        dosis: '5.000',
        unidadDeDosis: 'ml',
        retiroDeLecheHasta: '2026-10-04',
        retiroDeCarneHasta: '2026-10-29',
        estado: 'vigente',
      },
    });
    expect(sanidad.cuerpo).toMatchObject({ retiroDeCarneHasta: '2026-10-29', retiroDeLecheHasta: '2026-10-04' });
    expect(sanidad.cuerpo.aplicaciones).toHaveLength(2);
    expect(lista.cuerpo.map((a: { fecha: string }) => a.fecha)).toEqual(['2026-10-05', '2026-10-01']);
  });

  it('rechaza producto inactivo, dosis sin unidad, fecha futura, antes del alta y campos de más', async () => {
    const animalId = await nuevoAnimal();

    const inactivo = await cuenta.propietario.post(RUTA, aplicacion(animalId, { productoId: productoInactivoId }));
    const sinUnidad = await cuenta.propietario.post(RUTA, aplicacion(animalId, { dosis: '5' }));
    const futura = await cuenta.propietario.post(RUTA, aplicacion(animalId, { fecha: '2999-01-01' }));
    const antes = await cuenta.propietario.post(RUTA, aplicacion(animalId, { fecha: '2026-08-31' }));
    const dias = await cuenta.propietario.post(RUTA, aplicacion(animalId, { diasDeRetiroDeCarne: 400 }));
    const extra = await cuenta.propietario.post(RUTA, { ...aplicacion(animalId), retiroDeCarneHasta: '2030-01-01' });

    expect(inactivo.cuerpo.error.codigo).toBe('producto_sanitario_inactivo');
    expect(sinUnidad.cuerpo.error.codigo).toBe('aplicacion_invalida');
    expect(futura.cuerpo.error.codigo).toBe('fecha_futura');
    expect(antes.cuerpo.error.codigo).toBe('evento_fuera_de_la_vida');
    expect(dias.cuerpo.error.codigo).toBe('aplicacion_invalida');
    expect(extra.estado).toBe(400);
  });

  it('la otra cuenta no ve el animal ni sus aplicaciones', async () => {
    const animalId = await nuevoAnimal();
    const id = await aplicar(animalId);

    expect((await otraCuenta.propietario.post(RUTA, aplicacion(animalId))).estado).toBe(404);
    expect((await otraCuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(`${ANIMALES}/${animalId}/sanidad`)).estado).toBe(404);
    expect((await otraCuenta.propietario.delete(`${RUTA}/${id}`)).estado).toBe(404);
  });
});

describe('la lista «En retiro»', () => {
  it('trae solo los animales con retiro vigente, por clase', async () => {
    const enRetiro = await nuevoAnimal();
    const vencido = await nuevoAnimal();
    const sinRetiro = await nuevoAnimal();
    const soloLeche = await nuevoAnimal();
    await aplicar(enRetiro, { fecha: AYER });
    await aplicar(vencido, { fecha: '2026-09-02' });
    const vitamina = await s.crearProducto({ nombre: 'Vitamina AD', diasDeRetiroDeLeche: 0, diasDeRetiroDeCarne: 0 });
    await aplicar(sinRetiro, { productoId: vitamina });
    await aplicar(soloLeche, { fecha: AYER, diasDeRetiroDeCarne: 0 });

    const todos = await cuenta.propietario.get(`${RUTA}/en-retiro`);
    const carne = await cuenta.propietario.get(`${RUTA}/en-retiro?clase=carne`);
    const leche = await cuenta.propietario.get(`${RUTA}/en-retiro?clase=leche`);
    const ids = (respuesta: { cuerpo: { animalId: string }[] }) => respuesta.cuerpo.map((a) => a.animalId);

    expect(ids(todos)).toEqual(expect.arrayContaining([enRetiro, soloLeche]));
    expect(ids(todos)).not.toContain(vencido);
    expect(ids(todos)).not.toContain(sinRetiro);
    expect(ids(carne)).toContain(enRetiro);
    expect(ids(carne)).not.toContain(soloLeche);
    expect(ids(leche)).toContain(soloLeche);
    expect(todos.cuerpo.find((a: { animalId: string }) => a.animalId === enRetiro)).toMatchObject({
      retiroDeCarneHasta: sumarDias(AYER, 28),
    });
  });
});

describe('la clave de captura por API', () => {
  it('el reintento devuelve la misma aplicación (200) y la misma clave con otro contenido es un conflicto', async () => {
    const animalId = await nuevoAnimal();
    const cuerpo = aplicacion(animalId, { claveDeCaptura: crypto.randomUUID() });

    const primera = await cuenta.propietario.post(RUTA, cuerpo);
    const reintento = await cuenta.propietario.post(RUTA, cuerpo);
    const distinta = await cuenta.propietario.post(RUTA, { ...cuerpo, motivo: 'Otro motivo' });

    expect(primera.estado).toBe(201);
    expect(reintento.estado).toBe(200);
    expect(reintento.cuerpo).toMatchObject({ repetido: true, aplicacion: { id: primera.cuerpo.aplicacion.id } });
    expect(distinta.estado).toBe(409);
    expect(distinta.cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
  });
});

describe('aplicaciones en serie por API', () => {
  const fila = (animalId: string, cambios: Record<string, unknown> = {}) =>
    aplicacion(animalId, { claveDeCaptura: crypto.randomUUID(), ...cambios });

  it('guardan toda la serie dentro de una jornada y reenviarla no duplica', async () => {
    const jornadaId = await abrirJornada();
    const serie = { jornadaId, aplicaciones: [fila(await nuevoAnimal()), fila(await nuevoAnimal())] };

    const creada = await cuenta.propietario.post(`${RUTA}/serie`, serie);
    const reenviada = await cuenta.propietario.post(`${RUTA}/serie`, serie);
    const enLaJornada = await cuenta.propietario.get(`${RUTA}?jornadaId=${jornadaId}`);

    expect(creada.estado).toBe(201);
    expect(creada.cuerpo.aplicaciones).toHaveLength(2);
    expect(reenviada.cuerpo.aplicaciones.every((a: { repetido: boolean }) => a.repetido)).toBe(true);
    expect(enLaJornada.cuerpo).toHaveLength(2);
  });

  it('si una fila falla no se guarda ninguna y el mensaje dice cuál', async () => {
    const [a, b] = [await nuevoAnimal(), await nuevoAnimal()];
    const serie = { jornadaId: null, aplicaciones: [fila(a), fila(b, { dosis: '5' })] };

    const respuesta = await cuenta.propietario.post(`${RUTA}/serie`, serie);

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.mensaje).toContain('Aplicación 2 de la serie');
    expect((await cuenta.propietario.get(`${RUTA}?animalId=${a}`)).cuerpo).toHaveLength(0);
  });

  it('rechaza más de 1,000, una serie vacía y una jornada cerrada', async () => {
    const animalId = await nuevoAnimal();
    const jornadaId = await abrirJornada();
    await cuenta.propietario.post(`/api/ganaderia/jornadas/${jornadaId}/cierre`, {});
    const demasiadas = Array.from({ length: 1001 }, () => fila(animalId));

    expect((await cuenta.propietario.post(`${RUTA}/serie`, { jornadaId: null, aplicaciones: demasiadas })).estado).toBe(
      400,
    );
    expect((await cuenta.propietario.post(`${RUTA}/serie`, { jornadaId: null, aplicaciones: [] })).estado).toBe(400);
    const cerrada = await cuenta.propietario.post(`${RUTA}/serie`, { jornadaId, aplicaciones: [fila(animalId)] });
    expect(cerrada.cuerpo.error.codigo).toBe('jornada_cerrada');
  });
});
