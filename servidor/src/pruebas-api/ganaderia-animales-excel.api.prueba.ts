import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;

const permisosDe = (acciones: string[]) => [
  ...acciones.map((accion) => `ganaderia.animales.${accion}`),
  'empresas.localidades.ver',
];

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Animales Excel', usuario: 'propietarioexcel', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'EXC-1');
  await cuenta.propietario.post(RUTA, {
    arete: 'EXCEL-1',
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-09-01',
    localidadId,
  });
});

const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** El Excel exportado con nuevos aretes (y sin DIIO) en cada fila: el hato conocido, como si fuera otro. */
async function excelConAretesNuevos(exportado: Buffer, prefijo: string): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(exportado as unknown as ArrayBuffer);
  const hoja = libro.worksheets[0]!;
  const columnas = (hoja.getRow(1).values as string[]).map((titulo) => String(titulo));
  const columnaDe = (titulo: string) => columnas.indexOf(titulo);
  hoja.eachRow((fila, numero) => {
    if (numero === 1) return;
    fila.getCell(columnaDe('Arete')).value = `${prefijo}${numero}`;
    fila.getCell(columnaDe('DIIO')).value = null;
    fila.getCell(columnaDe('Arete de la madre')).value = null;
    fila.getCell(columnaDe('Arete del padre')).value = null;
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

describe('animales: Excel', () => {
  it('lo exportado, con otros aretes, se importa como inventario inicial (ensayo y definitivo)', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);
    const archivo = await excelConAretesNuevos(exportado.cuerpo, 'XL');
    const subir = (ensayo: boolean) =>
      cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=${ensayo}`, {
        nombreArchivo: 'animales.xlsx',
        tipoMime: TIPO_XLSX,
        contenido: archivo,
      });

    const ensayo = await subir(true);
    const antes = (await cuenta.propietario.get(RUTA)).cuerpo.length;
    const definitivo = await subir(false);
    const despues = (await cuenta.propietario.get(RUTA)).cuerpo;

    expect(exportado.estado).toBe(200);
    expect(ensayo.cuerpo).toMatchObject({ guardado: false });
    expect(definitivo.cuerpo).toMatchObject({ guardado: true });
    expect(despues.length).toBeGreaterThan(antes);
    expect(despues.some((a: { arete: string }) => a.arete.startsWith('XL'))).toBe(true);
  });

  it('con aretes repetidos el ensayo avisa por fila y no guarda nada', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=false`, {
      nombreArchivo: 'animales.xlsx',
      tipoMime: TIPO_XLSX,
      contenido: exportado.cuerpo,
    });

    expect(revision.cuerpo).toMatchObject({ guardado: false });
    expect(revision.cuerpo.errores.length).toBeGreaterThan(0);
  });

  it('la plantilla se baja con el permiso de importar y no con el de ver', async () => {
    const plantilla = await cuenta.propietario.get(`${RUTA}/plantilla`);
    const soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lectorexcel',
      apellidos: 'Delexcel',
      permisos: permisosDe(['ver']),
    });

    expect(plantilla.estado).toBe(200);
    expect((await soloVer.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });
});
