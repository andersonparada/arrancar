import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba, cuerpoDeParcela, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ANIMALES = '/api/ganaderia/animales';
const TRASLADOS = '/api/ganaderia/traslados';
const CLAVE = '/api/configuracion/ganaderia.ubicacion.potrero_obligatorio';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let propietario: ClienteApi;
let finca: string;
let otraFinca: string;
let potrero: string;
let potreroDeLaOtra: string;
let contador = 0;

const animal = (cambios: Record<string, unknown> = {}) => ({
  arete: `OB${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  localidadId: finca,
  fechaDeAlta: '2026-02-01',
  ...cambios,
});

const nuevaParcela = async (localidadId: string, tipoId: string, codigo: string): Promise<string> => {
  const cuerpo = cuerpoDeParcela({ localidadId, tipoId }, { codigo, nombre: `Potrero ${codigo}` });
  const creada = await propietario.post('/api/parcelas/parcelas', cuerpo);
  expect(creada.estado).toBe(201);
  return creada.cuerpo.id as string;
};

const nuevoAnimal = async (cambios: Record<string, unknown> = {}): Promise<string> => {
  const creado = await propietario.post(ANIMALES, animal(cambios));
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const exigir = async (valor: boolean) =>
  expect((await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor })).estado).toBeLessThan(300);

const rechazo = (campo: string) => ({ error: { codigo: 'potrero_obligatorio', detalles: { campo } } });

/** La plantilla con una fila, sin potrero. */
async function excelSinPotrero(): Promise<Buffer> {
  const plantilla = await propietario.get(`${ANIMALES}/plantilla`);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(plantilla.cuerpo as unknown as ArrayBuffer);
  const hoja = libro.worksheets[0]!;
  const titulos = Array.from(hoja.getRow(1).values as string[], (titulo) => String(titulo ?? ''));
  const valores = {
    Arete: 'OBX1',
    Especie: 'Bovino',
    Sexo: 'Hembra',
    Propósito: 'Cría',
    Categoría: 'vaca',
    Finca: 'OBL-1',
    'Fecha de alta': '2026-02-01',
    Propiedad: 'Propio',
  };
  const fila = hoja.getRow(2);
  for (const [titulo, valor] of Object.entries(valores)) {
    const columna = titulos.findIndex((t) => t.replace(' *', '') === titulo);
    expect(columna, titulo).toBeGreaterThan(0);
    fila.getCell(columna).value = valor;
  }
  return Buffer.from(await libro.xlsx.writeBuffer());
}

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Obligatorio', usuario: 'propietarioobligatorio', modulos });
  propietario = cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  finca = await crearLocalidadDePrueba(propietario, 'OBL-1');
  otraFinca = await crearLocalidadDePrueba(propietario, 'OBL-2');
  const tipoId = await tipoDeParcelaDePrueba(propietario);
  potrero = await nuevaParcela(finca, tipoId, 'OB-P1');
  potreroDeLaOtra = await nuevaParcela(otraFinca, tipoId, 'OB-P2');
});

describe('potrero obligatorio por API', () => {
  it('por omisión no se pide: se da de alta y se traslada sin potrero', async () => {
    const animalId = await nuevoAnimal();

    const traslado = await propietario.post(TRASLADOS, {
      fecha: '2026-03-01',
      animalIds: [animalId],
      localidadDeDestinoId: otraFinca,
    });

    expect(traslado.estado).toBe(201);
  });

  it('activado, el alta, la compra y el traslado sin potrero se rechazan señalando el campo', async () => {
    const animalId = await nuevoAnimal();
    await exigir(true);
    const { fechaDeAlta, localidadId, ...comprado } = animal();

    const alta = await propietario.post(ANIMALES, animal());
    const compra = await propietario.post('/api/ganaderia/compras', {
      fecha: fechaDeAlta,
      localidadId,
      proveedor: 'Vendedor',
      animales: [comprado],
    });
    const traslado = await propietario.post(TRASLADOS, {
      fecha: '2026-03-01',
      animalIds: [animalId],
      localidadDeDestinoId: otraFinca,
    });

    expect(alta.cuerpo).toMatchObject(rechazo('parcelaId'));
    expect(compra.cuerpo).toMatchObject(rechazo('parcelaId'));
    expect(traslado.cuerpo).toMatchObject(rechazo('parcelaDeDestinoId'));
  });

  it('activado, con potrero se da de alta y se traslada', async () => {
    await exigir(true);
    const animalId = await nuevoAnimal({ parcelaId: potrero });

    const traslado = await propietario.post(TRASLADOS, {
      fecha: '2026-03-01',
      animalIds: [animalId],
      localidadDeDestinoId: otraFinca,
      parcelaDeDestinoId: potreroDeLaOtra,
    });

    expect(traslado.estado).toBe(201);
  });

  it('activado, la fila del Excel sin potrero sale como error de esa columna', async () => {
    await exigir(true);

    const revision = await propietario.subirImagen('POST', `${ANIMALES}/importar?ensayo=true`, {
      nombreArchivo: 'animales.xlsx',
      tipoMime: TIPO_XLSX,
      contenido: await excelSinPotrero(),
    });

    expect(revision.cuerpo.errores).toEqual([
      expect.objectContaining({ columna: 'Potrero', mensaje: expect.stringContaining('Elija el potrero') }),
    ]);
  });

  it('la compra de varios animales a un potrero sin pastoreo avisa una sola vez', async () => {
    const { fechaDeAlta, localidadId, ...comprado } = animal({ parcelaId: potrero });

    const compra = await propietario.post('/api/ganaderia/compras', {
      fecha: fechaDeAlta,
      localidadId,
      proveedor: 'Vendedor',
      animales: [comprado, { ...comprado, arete: 'OBC2' }, { ...comprado, arete: 'OBC3' }],
    });

    expect(compra.estado).toBe(201);
    const avisos = compra.cuerpo.avisos as { codigo: string }[];
    expect(avisos.filter((aviso) => aviso.codigo === 'potrero_sin_pastoreo')).toHaveLength(1);
  });
});
