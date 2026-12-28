import ExcelJS from 'exceljs';
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/instalaciones';
const TRASLADOS = '/api/ganaderia/traslados';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
let otraCuenta: CuentaDePrueba;
let contador = 0;

beforeAll(async () => {
  await e.preparar('Instalaciones', 'duenoinstalaciones');
  e.publicarPermisos();
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Vecina', usuario: 'duenovecina', modulos });
});

const datos = (cambios: Record<string, unknown> = {}) => ({
  localidadId: e.finca,
  nombre: `Corral ${++contador}`,
  tipo: 'corral',
  capacidad: 50,
  activo: true,
  ...cambios,
});

async function nueva(cambios: Record<string, unknown> = {}): Promise<string> {
  const creada = await e.propietario.post(RUTA, datos(cambios));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

const instalacion = async (id: string) => (await e.propietario.get(`${RUTA}/${id}`)).cuerpo;
const ficha = async (lote: string) => (await e.propietario.get(`${LOTES}/${lote}`)).cuerpo;

/** Guarda el lote con los datos que ya tiene y los cambios pedidos. */
async function editarLote(lote: string, cambios: Record<string, unknown>) {
  const actual = await ficha(lote);
  const { codigo, nombre, finalidad, fechaDeInicio } = actual;
  const base = { codigo, nombre, finalidad, fechaDeInicio, pesoMetaKg: null, gdpMetaKg: null };
  return e.propietario.put(`${LOTES}/${lote}`, { ...base, fechaObjetivo: null, observaciones: null, ...cambios });
}

const trasladar = (loteId: string, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(TRASLADOS, {
    fecha: '2026-03-10',
    loteId,
    localidadDeDestinoId: e.otraFinca,
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

const auditoriaDe = (recurso: string, registroId: string) =>
  comoPropietario<{ accion: string; anterior: Record<string, unknown> }>(
    'select accion, anterior from core.auditoria where recurso = $1 and registro_id = $2 order by creado_en',
    [recurso, registroId],
  );

describe('catálogo de instalaciones', () => {
  it('se registra en una finca; el nombre no se repite en ella, pero sí en otra', async () => {
    const creada = await e.propietario.post(RUTA, datos({ nombre: 'Galpón 1', tipo: 'galpon' }));

    const repetida = await e.propietario.post(RUTA, datos({ nombre: 'galpon 1' }));
    const enOtra = await e.propietario.post(RUTA, datos({ nombre: 'Galpón 1', localidadId: e.otraFinca }));

    expect(creada.cuerpo).toMatchObject({ localidadId: e.finca, cabezas: 0, activo: true });
    expect([repetida.estado, enOtra.estado]).toEqual([409, 201]);
  });

  it('inactivar y eliminar quedan en la auditoría', async () => {
    const id = await nueva();

    await e.propietario.put(`${RUTA}/${id}`, datos({ activo: false }));
    const eliminada = await e.propietario.delete(`${RUTA}/${id}`);

    expect(eliminada.estado).toBe(204);
    const acciones = (await auditoriaDe('ganaderia.instalaciones', id)).map((fila) => fila.accion);
    expect(acciones).toEqual(['inactivar', 'eliminar']);
  });

  it('otra empresa no la ve ni puede ponerla en sus lotes', async () => {
    const id = await nueva();
    const finca = await crearLocalidadDePrueba(otraCuenta.propietario, 'VEC-A');
    const lote = { codigo: 'V-1', nombre: 'V-1', especie: 'bovino', finalidad: 'engorde', localidadId: finca };

    const creado = await otraCuenta.propietario.post(LOTES, {
      ...lote,
      fechaDeInicio: '2026-01-01',
      instalacionId: id,
    });

    expect((await otraCuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toEqual([]);
    expect(creado.estado).toBe(404);
  });
});

describe('el lote en una instalación', () => {
  it('es opcional, avisa la ocupación y no bloquea pasarse de la capacidad', async () => {
    const id = await nueva({ capacidad: 5 });
    const sinNada = await e.lote();
    const lote = await e.lote({ instalacionId: id });
    await e.entrada(lote, { cabezas: 12 });

    expect(await ficha(sinNada)).toMatchObject({ instalacionId: null, instalacion: null });
    expect(await ficha(lote)).toMatchObject({ instalacionId: id, instalacion: { capacidad: 5, cabezas: 12 } });
    expect((await instalacion(id)).cabezas).toBe(12);
  });

  it('solo entra en una activa de su finca; la que ya tiene se conserva aunque se inactive', async () => {
    const [propia, ajena] = [await nueva(), await nueva({ localidadId: e.otraFinca })];
    const inactiva = await nueva({ activo: false });
    const lote = await e.lote({ instalacionId: propia });

    const deOtraFinca = await editarLote(lote, { instalacionId: ajena });
    const conInactiva = await editarLote(lote, { instalacionId: inactiva });
    await e.propietario.put(`${RUTA}/${propia}`, datos({ activo: false }));
    const sinDecirla = await editarLote(lote, {});
    const diciendola = await editarLote(lote, { instalacionId: propia });
    const quitada = await editarLote(lote, { instalacionId: null });

    expect(deOtraFinca.cuerpo.error.codigo).toBe('instalacion_de_otra_finca');
    expect(conInactiva.cuerpo.error.codigo).toBe('instalacion_inactiva');
    expect([sinDecirla.cuerpo.instalacionId, diciendola.cuerpo.instalacionId]).toEqual([propia, propia]);
    expect(quitada.cuerpo.instalacionId).toBeNull();
  });

  it('con un lote abierto no se elimina ni cambia de finca; con uno cerrado, tampoco', async () => {
    const id = await nueva();
    const lote = await e.lote({ instalacionId: id });
    const mudar = () => e.propietario.put(`${RUTA}/${id}`, datos({ localidadId: e.otraFinca }));

    const abierto = [await e.propietario.delete(`${RUTA}/${id}`), await mudar()];
    await e.propietario.post(`${LOTES}/${lote}/cierre`, { fecha: '2026-02-01' });
    const cerrado = [await e.propietario.delete(`${RUTA}/${id}`), await mudar()];

    expect(abierto.map((r) => r.cuerpo.error.codigo)).toEqual(Array(2).fill('instalacion_con_lotes_abiertos'));
    expect(cerrado.map((r) => r.cuerpo.error.codigo)).toEqual(Array(2).fill('instalacion_con_historia'));
  });
});

describe('trasladar el lote de finca', () => {
  it('por cabezas, vacía la instalación y la anota en la auditoría del traslado', async () => {
    const id = await nueva({ nombre: 'Aprisco del traslado' });
    const lote = await e.lote({ instalacionId: id });
    await e.entrada(lote, { cabezas: 4 });

    const traslado = await trasladar(lote);

    expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
    expect((await ficha(lote)).instalacionId).toBeNull();
    expect(await auditoriaDe('ganaderia.traslados', traslado.cuerpo.traslado.id)).toEqual([
      { accion: 'quitar', anterior: { loteId: lote, instalacionId: id, instalacion: 'Aprisco del traslado' } },
    ]);
  });

  it('al anular regresa sin la que le pusieron en la otra finca, y queda anotada', async () => {
    const lote = await e.lote();
    await e.entrada(lote, { cabezas: 4 });
    const alla = await nueva({ localidadId: e.otraFinca });
    const traslado = (await trasladar(lote)).cuerpo.traslado.id as string;
    await editarLote(lote, { instalacionId: alla });

    const anulado = await e.propietario.post(`${TRASLADOS}/${traslado}/anulacion`, { motivo: 'Anotado por error' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
    expect(await ficha(lote)).toMatchObject({ localidadId: e.finca, instalacionId: null });
    const acciones = (await auditoriaDe('ganaderia.traslados', traslado)).map((fila) => fila.accion);
    expect(acciones).toEqual(['quitar', 'anular']);
  });

  it('un lote con animales también la deja', async () => {
    const id = await nueva();
    const lote = await e.lote({ especie: 'bovino', manejo: 'por_animal', instalacionId: id });
    const animal = await e.propietario.post('/api/ganaderia/animales', {
      arete: 'INS-1',
      especie: 'bovino',
      sexo: 'hembra',
      proposito: 'cria',
      categoria: 'vaca',
      fechaDeNacimiento: '2022-03-01',
      fechaDeAlta: '2026-01-01',
      origen: 'inventario_inicial',
      localidadId: e.finca,
    });
    expect(animal.estado, JSON.stringify(animal.cuerpo)).toBe(201);
    const puesto = await e.propietario.post(`${LOTES}/${lote}/animales`, {
      animalIds: [animal.cuerpo.animal.id],
      fecha: '2026-02-01',
    });
    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBeLessThan(300);
    expect((await instalacion(id)).cabezas).toBe(1);

    const traslado = await e.propietario.post(TRASLADOS, {
      fecha: '2026-03-10',
      loteId: lote,
      localidadDeDestinoId: e.otraFinca,
    });

    expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
    expect(await ficha(lote)).toMatchObject({ localidadId: e.otraFinca, instalacionId: null });
  });
});

describe('usuario con una sola finca', () => {
  it('solo ve y usa las instalaciones de la suya', async () => {
    const encargado = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Encargado',
      apellidos: 'Corrales',
      permisos: [
        'ganaderia.instalaciones.ver',
        'ganaderia.instalaciones.crear',
        'ganaderia.lotes.crear',
        'ganaderia.lotes.ver',
        'empresas.localidades.crear',
        'empresas.localidades.ver',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const suya = await crearLocalidadDePrueba(encargado, 'INS-S');
    const ajena = await nueva();

    const propia = await encargado.post(RUTA, datos({ localidadId: suya }));
    const enOtra = await encargado.post(RUTA, datos());
    const lista = await encargado.get(RUTA);
    const catalogo = await encargado.get('/api/ganaderia/catalogos');
    const lote = await encargado.post(LOTES, e.datosDeLote({ localidadId: suya, instalacionId: ajena }));

    expect([propia.estado, enOtra.estado, lote.estado]).toEqual([201, 404, 404]);
    expect(lista.cuerpo.map((i: { id: string }) => i.id)).toEqual([propia.cuerpo.id]);
    expect(catalogo.cuerpo.instalaciones.map((i: { id: string }) => i.id)).toEqual([propia.cuerpo.id]);
  });
});

/** El Excel exportado con un nombre nuevo en cada fila. */
async function conNombresNuevos(exportado: Buffer): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(exportado as unknown as ArrayBuffer);
  const hoja = libro.worksheets[0]!;
  const columna = (hoja.getRow(1).values as string[]).indexOf('Nombre');
  hoja.eachRow((fila, numero) => {
    if (numero > 1) fila.getCell(columna).value = `Importada ${numero}`;
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

describe('instalaciones: Excel', () => {
  it('lo exportado, con otros nombres, se importa en su finca', async () => {
    await nueva();
    const exportado = await e.propietario.get(`${RUTA}/exportar`);
    const antes = (await e.propietario.get(RUTA)).cuerpo.length;

    const importado = await e.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=false`, {
      nombreArchivo: 'instalaciones.xlsx',
      tipoMime: TIPO_XLSX,
      contenido: await conNombresNuevos(exportado.cuerpo),
    });

    expect(importado.cuerpo, JSON.stringify(importado.cuerpo)).toMatchObject({ guardado: true });
    expect((await e.propietario.get(RUTA)).cuerpo.length).toBe(antes * 2);
  });
});
