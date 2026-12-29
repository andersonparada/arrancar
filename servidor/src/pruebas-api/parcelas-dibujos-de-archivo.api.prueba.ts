import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cuerpoDeDibujo } from './soporte/escenario-de-dibujos.js';
import {
  RUTA_DE_PARCELAS as RUTA,
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let soloVe: ClienteApi;
let deOtraLocalidad: ClienteApi;
let parcelaId: string;

const CUADRO = '-90.5,14.6 -90.499,14.6 -90.499,14.601 -90.5,14.601 -90.5,14.6';
const kml = (nombre = 'Lote del río') =>
  `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><name>${nombre}</name>` +
  `<Polygon><outerBoundaryIs><LinearRing><coordinates>${CUADRO}</coordinates></LinearRing></outerBoundaryIs></Polygon>` +
  '</Placemark></kml>';
const rutaDeLeer = (id: string) => `${RUTA}/${id}/dibujos/leer`;
const subir = (cliente: ClienteApi, texto: string | Buffer, id = parcelaId) =>
  cliente.subirImagen('POST', rutaDeLeer(id), {
    nombreArchivo: 'finca.kml',
    tipoMime: 'application/octet-stream',
    contenido: Buffer.from(texto),
  });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Con archivos de terreno',
    usuario: 'propietariokml',
    modulos: ['terceros', 'parcelas'],
  });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Ajena a los archivos',
    usuario: 'propietarioajenokml',
    modulos: ['terceros', 'parcelas'],
  });
  const localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'KML-1');
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  const creada = await cuenta.propietario.post(
    RUTA,
    cuerpoDeParcela({ localidadId, tipoId }, { codigo: 'K-1', nombre: 'La del plano' }),
  );
  parcelaId = creada.cuerpo.id as string;
  soloVe = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo',
    apellidos: 'Mirakml',
    permisos: ['parcelas.parcelas.ver'],
  });
  deOtraLocalidad = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Localidad',
    permisos: ['parcelas.parcelas.ver', 'parcelas.dibujos.crear'],
  });
});

describe('leer un KML por API', () => {
  it('devuelve las figuras sin guardar nada, y la elegida se registra por la ruta de siempre', async () => {
    const leido = await subir(cuenta.propietario, kml());
    const antes = await cuenta.propietario.get(`${RUTA}/${parcelaId}/dibujos`);
    const [figura] = leido.cuerpo.figuras;
    const guardado = await cuenta.propietario.post(
      `${RUTA}/${parcelaId}/dibujos`,
      cuerpoDeDibujo({
        metodo: 'archivo',
        formatoDeArchivo: 'kml',
        nombreDeArchivo: leido.cuerpo.nombreDeArchivo,
        huellaDeArchivo: leido.cuerpo.huellaDeArchivo,
        geometria: figura.geometria,
        esquinas: null,
        errorDeCierreM: null,
      }),
    );

    expect(leido.estado).toBe(200);
    expect(figura).toMatchObject({ nombre: 'Lote del río', problema: null, vertices: 4 });
    expect(leido.cuerpo.huellaDeArchivo).toMatch(/^[0-9a-f]{64}$/);
    expect(antes.cuerpo.dibujos).toEqual([]);
    expect(guardado.estado).toBe(201);
    expect(guardado.cuerpo.dibujos[0]).toMatchObject({
      metodo: 'archivo',
      nombreDeArchivo: 'finca.kml',
      areaCalculadaM2: figura.areaCalculadaM2,
    });
  });

  it('al guardar no acepta otro formato, ni un archivo sin nombre, ni una caminata con archivo', async () => {
    const enviar = (cambios: Record<string, unknown>) =>
      cuenta.propietario.post(`${RUTA}/${parcelaId}/dibujos`, cuerpoDeDibujo(cambios));
    const archivo = { metodo: 'archivo', formatoDeArchivo: 'kml', esquinas: null, errorDeCierreM: null };

    for (const cambios of [
      { ...archivo, formatoDeArchivo: 'dxf', nombreDeArchivo: 'a.dxf', huellaDeArchivo: 'a'.repeat(64) },
      archivo,
      { nombreDeArchivo: 'a.kml', huellaDeArchivo: 'a'.repeat(64) },
      { metodo: 'tabla', esquinas: null, errorDeCierreM: null },
    ]) {
      expect((await enviar(cambios)).cuerpo.error.codigo).toBe('dibujo_invalido');
    }
  });

  it('rechaza sin permiso, de otra empresa y de otra localidad', async () => {
    expect((await subir(soloVe, kml())).estado).toBe(403);
    expect((await subir(otraCuenta.propietario, kml())).estado).toBe(404);
    expect((await subir(deOtraLocalidad, kml())).estado).toBe(404);
  });

  it('rechaza un DOCTYPE, un KMZ y más de 1 MB, cada uno con su aviso', async () => {
    const doctype = await subir(cuenta.propietario, '<!DOCTYPE kml><kml/>');
    const kmz = await subir(cuenta.propietario, 'PK\u0003\u0004');
    const enorme = await subir(cuenta.propietario, Buffer.alloc(1024 * 1024 + 1, 0x20));

    expect(doctype.cuerpo.error.codigo).toBe('xml_no_aceptado');
    expect(kmz.cuerpo.error.mensaje).toContain('Google Earth');
    expect(enorme.estado).toBe(413);
  });

  it('convierte una tabla con los tres sistemas sin guardar, y el dibujo elegido se registra como tabla', async () => {
    const filas = [
      { x: 500_000, y: 1_614_400 },
      { x: 500_100, y: 1_614_400 },
      { x: 500_100, y: 1_614_500 },
      { x: 500_000, y: 1_614_500 },
    ];
    const convertido = await cuenta.propietario.post(`${RUTA}/${parcelaId}/dibujos/convertir`, { filas });
    const [gtm] = convertido.cuerpo.lecturas;
    const guardado = await cuenta.propietario.post(
      `${RUTA}/${parcelaId}/dibujos`,
      cuerpoDeDibujo({
        metodo: 'tabla',
        sistemaDeOrigen: 'gtm',
        geometria: gtm.figura.geometria,
        esquinas: null,
        errorDeCierreM: null,
      }),
    );

    expect(convertido.cuerpo.lecturas.map((l: { sistema: string }) => l.sistema)).toEqual(['gtm', 'utm15', 'utm16']);
    // Las posiciones se guardan con 7 decimales (alrededor de 1 cm).
    expect(Number(gtm.figura.areaCalculadaM2)).toBeCloseTo(10_000, -1);
    expect(guardado.estado).toBe(201);
  });

  it('la tabla exige de 3 a 500 filas con cifras posibles, y ver la parcela', async () => {
    const convertir = (cliente: ClienteApi, filas: unknown) =>
      cliente.post(`${RUTA}/${parcelaId}/dibujos/convertir`, { filas });
    const fila = { x: 500_000, y: 1_614_400 };

    expect((await convertir(cuenta.propietario, [fila, fila])).estado).toBe(400);
    expect((await convertir(cuenta.propietario, Array(501).fill(fila))).estado).toBe(400);
    expect((await convertir(cuenta.propietario, [fila, fila, { x: 1e300, y: 0 }])).estado).toBe(400);
    expect((await convertir(soloVe, [fila, fila, fila])).estado).toBe(403);
    expect((await convertir(otraCuenta.propietario, [fila, fila, fila])).estado).toBe(404);
    expect((await convertir(deOtraLocalidad, [fila, fila, fila])).estado).toBe(404);
  });

  it('admite 10 archivos por minuto y usuario', async () => {
    let ultima = await subir(cuenta.propietario, kml());
    for (let i = 0; i < 10 && ultima.estado !== 429; i += 1) ultima = await subir(cuenta.propietario, kml());

    expect(ultima.estado).toBe(429);
  });
});
