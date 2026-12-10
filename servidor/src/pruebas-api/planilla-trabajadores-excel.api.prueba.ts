import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  dpiValido,
  nuevaPersona,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ENCABEZADOS = [
  'Nombres',
  'Apellidos',
  'DPI',
  'NIT',
  'Sexo',
  'Fecha de nacimiento',
  'Departamento de vecindad (código)',
  'Municipio de vecindad (código)',
  'Puesto',
  'Grupo de pago',
  'Localidad',
  'Fecha de inicio',
  'Fecha de fin estimada',
  'Fecha de celebración (si hay contrato escrito)',
  'Antigüedad desde (si no, la fecha de inicio)',
  'Motivo de la antigüedad (obligatorio si difiere del inicio)',
  'Hecho que da fin al contrato (plazo fijo)',
];
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let nombres: { puesto: string; grupo: string; localidad: string };

/** Un `.xlsx` con los encabezados de la plantilla y las filas dadas. */
async function archivo(filas: unknown[][]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Trabajadores');
  hoja.addRow(ENCABEZADOS);
  filas.forEach((fila) => hoja.addRow(fila));
  return Buffer.from(await libro.xlsx.writeBuffer());
}

const fila = (cambios: Record<number, unknown> = {}) => {
  const base: unknown[] = [
    'Marta',
    'Excel',
    null,
    null,
    'Femenino',
    new Date(Date.UTC(1992, 3, 15)),
    '01',
    '01',
    nombres.puesto,
    nombres.grupo,
    nombres.localidad,
    new Date(Date.UTC(2026, 2, 2)),
    new Date(Date.UTC(2026, 5, 30)),
    null,
    null,
    null,
    'Fin de la cosecha de tabaco 2026',
  ];
  Object.entries(cambios).forEach(([indice, valor]) => (base[Number(indice)] = valor));
  return base;
};

const subir = (usuario: ClienteApi, contenido: Buffer, ensayo: boolean) =>
  usuario.subirImagen('POST', `${RUTA}/importar?ensayo=${ensayo}`, {
    nombreArchivo: 'trabajadores.xlsx',
    tipoMime: TIPO_XLSX,
    contenido,
  });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Trabajadores Excel',
    usuario: 'propietariotrabajadoresexcel',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  const nombreDe = async (ruta: string) => (await cuenta.propietario.get(ruta)).cuerpo.nombre as string;
  nombres = {
    puesto: await nombreDe(`/api/planilla/puestos/${escenario.puestoId}`),
    grupo: await nombreDe(`/api/planilla/grupos-de-pago/${escenario.grupoDePagoId}`),
    localidad: await nombreDe(`/api/empresas/localidades/${escenario.localidadId}`),
  };
});

describe('exportar trabajadores a Excel', () => {
  it('lleva la cuenta enmascarada, sin DPI, y un nombre con «=» sale como texto (S9.4 y S9.5)', async () => {
    const persona = await nuevaPersona(cuenta, { nombres: '=HYPERLINK("http://sitio.invalido","clic")' });
    const alta = altaDeTrabajador(
      { ...escenario, terceroId: persona },
      {
        trabajador: {
          formaDePago: 'transferencia',
          cuenta: { banco: 'Banrural', tipoDeCuenta: 'monetaria', numeroDeCuenta: '3012345678' },
        },
      },
    );
    expect((await cuenta.propietario.post(RUTA, alta)).estado).toBe(201);

    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(exportado.estado, JSON.stringify(exportado.cuerpo)).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(exportado.cuerpo as unknown as ExcelJS.Buffer);
    const hoja = libro.getWorksheet('Trabajadores')!;
    const celdas = hoja.getRows(1, hoja.rowCount)!.flatMap((f) => (f.values as unknown[]).slice(1));
    expect(celdas.some((celda) => typeof celda === 'string' && celda.startsWith('=HYPERLINK'))).toBe(true);
    expect(celdas.every((celda) => typeof celda !== 'object' || celda === null || celda instanceof Date)).toBe(true);
    expect(celdas).toContain('••••5678');
    expect(JSON.stringify(celdas)).not.toContain('3012345678');
    expect(celdas).toContain(110);
  });

  it('exportar pide ver montos (lleva el salario); la plantilla y la importación no', async () => {
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Excel',
      apellidos: 'Sin montos',
      permisos: ['planilla.trabajadores.ver', 'planilla.trabajadores.exportar', 'planilla.trabajadores.importar'],
    });

    expect((await sinMontos.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await sinMontos.get(`${RUTA}/plantilla`)).estado).toBe(200);
  });
});

describe('importar trabajadores desde Excel', () => {
  it('el ensayo revisa y no guarda; al confirmar da de alta con el puesto por su nombre', async () => {
    const dpi = dpiValido(777001);
    const contenido = await archivo([fila({ 0: 'Rosa', 1: 'Importada', 2: dpi })]);

    const ensayo = await subir(cuenta.propietario, contenido, true);
    const antes = (await cuenta.propietario.get(RUTA)).cuerpo.length;
    const real = await subir(cuenta.propietario, contenido, false);

    expect(ensayo.cuerpo).toMatchObject({ guardado: false, errores: [] });
    expect(real.cuerpo).toMatchObject({ guardado: true, filas: 1 });
    const lista = (await cuenta.propietario.get(RUTA)).cuerpo as Array<{ id: string; nombre: string }>;
    expect(lista).toHaveLength(antes + 1);
    const nuevo = lista.find((t) => t.nombre.startsWith('Rosa'))!;
    const ficha = (await cuenta.propietario.get(`${RUTA}/${nuevo.id}`)).cuerpo;
    expect(ficha.trabajador).toMatchObject({ sexo: 'F', fechaDeNacimiento: '1992-04-15', datosIncompletos: false });
    expect(ficha.condiciones[0]).toMatchObject({ puestoId: escenario.puestoId, salarioBase: '110.00' });
  });

  it('exige la fecha de nacimiento (P-24) y un puesto que exista, y no guarda nada si una fila falla', async () => {
    const contenido = await archivo([
      fila({ 0: 'Ana', 5: null }),
      fila({ 0: 'Eva', 8: 'Puesto que no existe' }),
      fila({ 0: 'Zoila', 1: 'Buena' }),
    ]);

    const respuesta = await subir(cuenta.propietario, contenido, false);

    expect(respuesta.cuerpo.guardado).toBe(false);
    const columnas = respuesta.cuerpo.errores.map((e: { fila: number; columna: string }) => [e.fila, e.columna]);
    expect(columnas).toContainEqual([2, 'Fecha de nacimiento']);
    expect(columnas).toContainEqual([3, 'Puesto']);
    const lista = (await cuenta.propietario.get(RUTA)).cuerpo as Array<{ nombre: string }>;
    expect(lista.some((t) => t.nombre.startsWith('Zoila'))).toBe(false);
  });

  it('lleva la antigüedad anterior al sistema con su motivo y la fecha de celebración del contrato escrito', async () => {
    const antes = new Date(Date.UTC(2024, 0, 10));
    const sinMotivo = await subir(cuenta.propietario, await archivo([fila({ 0: 'Sin', 14: antes })]), false);
    const contenido = await archivo([
      fila({
        0: 'Antigua',
        1: 'Cargada',
        14: antes,
        15: 'Carga inicial de la finca',
        13: new Date(Date.UTC(2026, 2, 2)),
      }),
    ]);

    const real = await subir(cuenta.propietario, contenido, false);

    expect(sinMotivo.cuerpo.guardado).toBe(false);
    expect(sinMotivo.cuerpo.errores[0].mensaje).toContain('motivo');
    expect(real.cuerpo, JSON.stringify(real.cuerpo)).toMatchObject({ guardado: true, filas: 1 });
    const lista = (await cuenta.propietario.get(RUTA)).cuerpo as Array<{ id: string; nombre: string }>;
    const nuevo = lista.find((t) => t.nombre.startsWith('Antigua'))!;
    const ficha = (await cuenta.propietario.get(`${RUTA}/${nuevo.id}`)).cuerpo;
    expect(ficha.relaciones[0]).toMatchObject({
      antiguedadDesde: '2024-01-10',
      contratoEscrito: true,
      fechaDeCelebracion: '2026-03-02',
    });
  });

  it('importar exige su permiso', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Excel',
      permisos: ['planilla.trabajadores.ver', 'planilla.trabajadores.exportar'],
    });

    const respuesta = await subir(lector, await archivo([fila()]), true);

    expect(respuesta.estado).toBe(403);
  });
});
