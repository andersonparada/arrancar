import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const CLAVE = '/api/configuracion/ganaderia.especies.habilitadas';
const ANIMALES = '/api/ganaderia/animales';
const RAZAS = '/api/ganaderia/razas';
const CONTEOS = '/api/ganaderia/conteos';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
let sinCambios: CuentaDePrueba;

beforeAll(async () => {
  await e.preparar('Granja', 'duenogranja');
  e.publicarPermisos();
  const valor = ['bovino', 'porcino', 'ave'];
  expect((await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor })).estado).toBeLessThan(300);
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  sinCambios = await darDeAltaCuenta(entorno, { nombre: 'Solo hato', usuario: 'duenosinaves', modulos });
});

const pollos = (cambios: Record<string, unknown> = {}) => e.lote({ especie: 'ave', manejo: 'por_cabezas', ...cambios });

const comprar = (loteId: string, cabezas: number) =>
  e.propietario.post('/api/ganaderia/compras', {
    claveDeCaptura: randomUUID(),
    fecha: '2026-02-01',
    localidadId: e.finca,
    proveedor: 'Incubadora',
    lineasDeLote: [{ loteId, categoria: 'pollo_de_engorde', cabezas, pesoTotalKg: null }],
  });

const muertes = (loteId: string, cambios: Record<string, unknown>) =>
  e.propietario.post(`${LOTES}/${loteId}/muertes`, {
    fecha: '2026-02-01',
    categoria: 'pollo_de_engorde',
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

const libroDe = async (loteId: string) => (await e.propietario.get(`${LOTES}/${loteId}/movimientos`)).cuerpo;

const codigoDe = (respuesta: { cuerpo: { error?: { codigo: string } } }) => respuesta.cuerpo.error?.codigo;

describe('pollo de engorde, de la compra al cierre del lote', () => {
  it('el primer día pasan 25 muertes sin causa y la 26 la pide, contando las ya anotadas', async () => {
    const lote = await pollos();
    expect((await comprar(lote, 5088)).estado).toBe(201);

    const primeras = await muertes(lote, { muertes: 20 });
    const deMas = await muertes(lote, { muertes: 10 });
    const justas = await muertes(lote, { muertes: 5 });
    const laVeintiseis = await muertes(lote, { muertes: 1 });

    expect([primeras.estado, justas.estado]).toEqual([201, 201]);
    expect([codigoDe(deMas), codigoDe(laVeintiseis)]).toEqual(['mortalidad_pide_causa', 'mortalidad_pide_causa']);
  });

  it('cierra en cero con la mortalidad del 4.13 %', async () => {
    const lote = await pollos();
    expect((await comprar(lote, 5088)).estado).toBe(201);
    // Las 150 normales, repartidas bajo el tope de cada día (0.5 % del saldo).
    for (let dia = 2; dia <= 8; dia++)
      expect((await muertes(lote, { fecha: `2026-02-0${dia}`, muertes: dia < 8 ? 22 : 18 })).estado).toBe(201);
    expect(
      (await muertes(lote, { fecha: '2026-02-20', muertes: 60, causa: 'otra', detalleDeCausa: 'Ola de calor' })).estado,
    ).toBe(201);
    const pesaje = await e.propietario.post(`${LOTES}/${lote}/pesajes`, {
      fecha: '2026-03-01',
      cabezasPesadas: 100,
      pesoTotalKg: '230',
      observaciones: null,
    });
    const venta = await e.propietario.post('/api/ganaderia/ventas', {
      claveDeCaptura: randomUUID(),
      fecha: '2026-03-15',
      cliente: 'Pollería',
      lineasDeLote: [{ loteId: lote, categoria: 'pollo_de_engorde', cabezas: 4860 }],
    });
    expect(pesaje.cuerpo).toMatchObject({ pesoPromedioKg: 2.3 });
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);

    await anotarFaltante(lote, 18);
    const cierre = await e.propietario.post(`${LOTES}/${lote}/cierre`, { fecha: '2026-03-20' });

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBeLessThan(300);
    const libro = await libroDe(lote);
    expect(libro.saldos).toEqual([]);
    expect(libro.mortalidad).toEqual({ entradas: 5088, muertes: 210, porcentaje: 4.13 });
  });

  it('en 20 gallinas pasan 3 muertes y 4 piden causa', async () => {
    const lote = await pollos({ finalidad: 'cria' });
    await e.entrada(lote, { categoria: 'gallina', cabezas: 20 });
    const gallinas = { categoria: 'gallina', fecha: '2026-02-03' };

    expect(codigoDe(await muertes(lote, { ...gallinas, muertes: 4 }))).toBe('mortalidad_pide_causa');
    expect((await muertes(lote, { ...gallinas, muertes: 3 })).estado).toBe(201);
  });
});

/** Cuenta el lote como vacío y anota lo que faltó como extravío. */
async function anotarFaltante(loteId: string, cabezas: number): Promise<void> {
  const conteo = await e.propietario.post(CONTEOS, { localidadId: e.finca, fecha: '2026-03-18', responsable: 'Juan' });
  const id = conteo.cuerpo.id as string;
  const linea = { loteId, especie: 'ave', categoria: 'pollo_de_engorde', propiedad: 'propio', parcelaId: null };
  const lineas = await e.propietario.put(`${CONTEOS}/${id}/lineas`, { lineas: [{ ...linea, cabezasContadas: 0 }] });
  expect(lineas.estado, JSON.stringify(lineas.cuerpo)).toBeLessThan(300);
  expect((await e.propietario.post(`${CONTEOS}/${id}/cierre`)).estado).toBeLessThan(300);
  const faltante = await e.propietario.post(`${CONTEOS}/${id}/faltantes`, {
    loteId,
    tipo: 'extravio',
    categoria: 'pollo_de_engorde',
    cabezas,
    detalleDeCausa: 'No aparecieron al contar',
    claveDeCaptura: randomUUID(),
  });
  expect(faltante.estado, JSON.stringify(faltante.cuerpo)).toBeLessThan(300);
}

describe('cerdos', () => {
  it('nacen 11 lechones, muere 1 y se destetan 10', async () => {
    const lote = await e.lote({ especie: 'porcino', finalidad: 'cria' });
    await e.entrada(lote, { tipo: 'nacimiento', categoria: 'lechon', cabezas: 11 });
    const muerte = await muertes(lote, { categoria: 'lechon', fecha: '2026-02-02', muertes: 1 });
    const destete = await e.propietario.post(`${LOTES}/${lote}/pasos`, {
      fecha: '2026-02-22',
      categoria: 'lechon',
      cabezas: 10,
      loteDestinoId: lote,
      categoriaDestino: 'destetado',
      claveDeCaptura: randomUUID(),
    });

    expect([muerte.estado, destete.estado], JSON.stringify(destete.cuerpo)).toEqual([201, 201]);
    const libro = await libroDe(lote);
    expect(libro.saldos).toEqual([{ categoria: 'destetado', cabezas: 10 }]);
    expect(libro.mortalidad).toEqual({ entradas: 11, muertes: 1, porcentaje: 9.09 });
  });

  it('una cerda con arete entra como primeriza, pero no se le registra servicio ni parto', async () => {
    const cerda = await e.propietario.post(ANIMALES, {
      arete: 'C-1',
      especie: 'porcino',
      sexo: 'hembra',
      proposito: 'cria',
      fechaDeNacimiento: '2025-06-01',
      fechaDeAlta: '2026-02-01',
      localidadId: e.finca,
      categoria: 'primeriza',
      fierroAjeno: 'Fierro X',
    });
    expect(cerda.cuerpo.animal, JSON.stringify(cerda.cuerpo)).toMatchObject({ categoria: 'primeriza' });
    const hembraId = cerda.cuerpo.animal.id as string;

    const servicio = await e.propietario.post('/api/ganaderia/servicios', {
      hembraId,
      fecha: '2026-03-01',
      tipo: 'monta_natural',
      toroExterno: 'Verraco vecino',
    });
    const parto = await e.propietario.post('/api/ganaderia/partos', {
      madreId: hembraId,
      fecha: '2026-03-01',
      tipo: 'normal',
      crias: [],
    });

    for (const respuesta of [servicio, parto]) {
      expect(codigoDe(respuesta), JSON.stringify(respuesta.cuerpo)).toBe('especie_sin_reproduccion');
      expect(respuesta.cuerpo.error.mensaje).toContain('lote por cabezas');
    }
  });

  it('siembra razas de cerdo y ninguna de aves, que no se registran una por una', async () => {
    const razas = (await e.propietario.get(RAZAS)).cuerpo as { especie: string }[];
    const gallina = await e.propietario.post(ANIMALES, {
      arete: 'G-1',
      especie: 'ave',
      sexo: 'hembra',
      proposito: 'cria',
      categoria: 'gallina',
      fechaDeAlta: '2026-02-01',
      localidadId: e.finca,
    });

    expect(razas.filter((raza) => raza.especie === 'porcino').length).toBeGreaterThan(0);
    expect(razas.filter((raza) => raza.especie === 'ave')).toEqual([]);
    expect(codigoDe(gallina)).toBe('especie_sin_animales');
  });

  it('un lote de cerdos o de aves no puede ser de ordeño', async () => {
    const creado = await e.propietario.post(LOTES, e.datosDeLote({ especie: 'porcino', finalidad: 'ordeno' }));

    expect(codigoDe(creado)).toBe('lote_invalido');
  });
});

/** La plantilla de lotes con una fila escrita por el título de cada columna; lo que no se da queda vacío. */
async function plantillaConUnLote(datos: Record<string, unknown>): Promise<Buffer> {
  const plantilla = await e.propietario.get(`${LOTES}/plantilla`);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(plantilla.cuerpo as unknown as ArrayBuffer);
  const hoja = libro.worksheets[0]!;
  const titulos = hoja.getRow(1).values as string[];
  titulos.forEach((titulo, columna) => {
    if (titulo in datos) hoja.getRow(2).getCell(columna).value = datos[titulo] as string;
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

describe('el Excel de los lotes', () => {
  it('importa un lote de aves sin decir el manejo: va por cabezas', async () => {
    const lotes = (await e.propietario.get(LOTES)).cuerpo as { localidadNombre: string; localidadId: string }[];
    const finca = lotes.find((lote) => lote.localidadId === e.finca)!.localidadNombre;
    const contenido = await plantillaConUnLote({
      Código: 'XL-AVES',
      Nombre: 'Galpón importado',
      Finca: finca,
      Especie: 'Aves',
      Finalidad: 'Engorde',
      'Fecha de inicio': '2026-02-01',
    });

    const importado = await e.propietario.subirImagen('POST', `${LOTES}/importar?ensayo=false`, {
      nombreArchivo: 'lotes.xlsx',
      tipoMime: TIPO_XLSX,
      contenido,
    });

    expect(importado.cuerpo, JSON.stringify(importado.cuerpo)).toMatchObject({ guardado: true });
    const creado = (await e.propietario.get(LOTES)).cuerpo.find((l: { codigo: string }) => l.codigo === 'XL-AVES');
    expect(creado).toMatchObject({ especie: 'ave', manejo: 'por_cabezas' });
  });
});

describe('la empresa que no habilitó cerdos ni aves', () => {
  it('no puede usarlas ni las ve en sus plantillas', async () => {
    const lote = await sinCambios.propietario.post(LOTES, e.datosDeLote({ especie: 'ave' }));
    const textos: string[] = [];
    for (const ruta of [LOTES, ANIMALES, RAZAS]) {
      const libro = new ExcelJS.Workbook();
      await libro.xlsx.load((await sinCambios.propietario.get(`${ruta}/plantilla`)).cuerpo as unknown as ArrayBuffer);
      libro.eachSheet((hoja) => hoja.eachRow((fila) => textos.push(String((fila.values as unknown[]).join(' ')))));
    }

    expect(['especie_no_habilitada', 'no_encontrado']).toContain(codigoDe(lote));
    expect(textos.join('\n')).not.toMatch(/Cerdo|\bAves?\b|Manejo/);
  });
});
