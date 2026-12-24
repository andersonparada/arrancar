import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { RUTA_DE_DESCUENTOS as RUTA, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';

const entorno = usarEntornoApi();
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ENCABEZADOS = [
  'Persona',
  'Clase',
  'Forma',
  'Cuota',
  'Porcentaje',
  'Monto total',
  'Empieza el',
  'Juzgado',
  'Expediente',
  'Fecha en que la empresa recibió la orden',
  'Alcanza aguinaldo y Bono 14',
  'Incluye la bonificación',
  'Alimentos atrasados desde',
  'Consta la autorización escrita',
  'En la liquidación',
  'Monto en la liquidación',
  'Alcanza la indemnización',
  'Subtipo de deuda',
  'Tipo de constancia',
  'Número de constancia',
  'Fecha de constancia',
  'Beneficiario',
  'Número del oficio',
  'Fecha del oficio',
  'Quién recibió el oficio',
  'A quién manda entregar',
  'Desde cuándo rigen',
  'Manda cobrar atrasos',
  'Alcanza lo ya retenido',
  'Qué trae el oficio',
];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let codigo: string;
let beneficiario: string;

/** Un `.xlsx` con los encabezados de la plantilla y las filas dadas. */
async function archivo(filas: unknown[][]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Descuentos');
  hoja.addRow(ENCABEZADOS);
  filas.forEach((fila) => hoja.addRow(fila));
  return Buffer.from(await libro.xlsx.writeBuffer());
}

const fila = (cambios: Record<number, unknown> = {}) => {
  const base: unknown[] = [
    codigo,
    'Préstamo de tercero',
    'Cuota por planilla',
    25,
    null,
    250,
    new Date(Date.UTC(2026, 2, 2)),
    null,
    null,
    null,
    'No',
    'No',
    null,
    'Sí',
    null,
    null,
    null,
    null,
    'Autorización del trabajador',
    'A-1',
    null,
    beneficiario,
    ...Array(8).fill(null),
  ];
  Object.entries(cambios).forEach(([indice, valor]) => (base[Number(indice)] = valor));
  return base;
};

/** Una fila de embargo por alimentos con juzgado, expediente y lo que la orden manda retener de la liquidación. */
const deEmbargo = (cambios: Record<number, unknown> = {}) =>
  fila({
    1: 'Embargo por alimentos',
    5: 2000,
    7: 'Juzgado Primero de Familia',
    8: '01234-2026-00077',
    9: new Date(Date.UTC(2026, 1, 20)),
    13: 'No',
    18: null,
    19: null,
    22: 'O-77',
    23: new Date(Date.UTC(2026, 1, 18)),
    24: 'Ana Pérez, administración',
    25: 'Al beneficiario',
    26: 'No lo dice',
    27: 'No los ordena',
    28: 'No lo dice',
    29: 'Otra parte',
    ...cambios,
  });

const subir = (usuario: ClienteApi, contenido: Buffer, ensayo: boolean) =>
  usuario.subirImagen('POST', `${RUTA}/importar?ensayo=${ensayo}`, {
    nombreArchivo: 'descuentos.xlsx',
    tipoMime: TIPO_XLSX,
    contenido,
  });

const descuentosDe = async () =>
  (await cuenta.propietario.get(RUTA)).cuerpo as Array<{
    cuota: string;
    clase: string;
    enLaLiquidacion: string | null;
    montoEnLaLiquidacion: string | null;
    alcanzaIndemnizacion: boolean;
  }>;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Descuentos Excel',
    usuario: 'propietariodescuentosexcel',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  codigo = (await cuenta.propietario.get(`/api/planilla/trabajadores/${escenario.trabajadorId}`)).cuerpo.trabajador
    .codigo;
  const tercero = await cuenta.propietario.get(`/api/terceros/${escenario.terceroId}`);
  beneficiario = tercero.cuerpo.nombreMostrar;
});

describe('Excel de descuentos', () => {
  it('exportar lleva la persona por su nombre, la clase y lo descontado', async () => {
    await crearDescuento(cuenta.propietario, prestamoDe(escenario, { cuota: '12.34' }));

    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(exportado.estado, JSON.stringify(exportado.cuerpo)).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(exportado.cuerpo as unknown as ExcelJS.Buffer);
    const hoja = libro.getWorksheet('Descuentos')!;
    const celdas = hoja.getRows(1, hoja.rowCount)!.flatMap((f) => (f.values as unknown[]).slice(1));
    expect(celdas).toContain('Préstamo de tercero');
    expect(celdas).toContain(12.34);
    expect(celdas).toEqual(expect.arrayContaining(['Descontado', 'Abonado', 'Reintegrado', 'Saldo']));
  });

  it('el ensayo revisa y no guarda; al confirmar crea el descuento con las mismas reglas del formulario', async () => {
    const antes = (await descuentosDe()).length;
    const contenido = await archivo([fila()]);

    const ensayo = await subir(cuenta.propietario, contenido, true);
    const real = await subir(cuenta.propietario, contenido, false);

    expect(ensayo.cuerpo).toMatchObject({ guardado: false, errores: [] });
    expect(real.cuerpo).toMatchObject({ guardado: true, filas: 1 });
    expect((await descuentosDe()).some((d) => d.cuota === '25.00')).toBe(true);
    expect(await descuentosDe()).toHaveLength(antes + 1);
  });

  it('un embargo sin juzgado y un voluntario sin autorización se rechazan por fila, sin guardar nada', async () => {
    const antes = (await descuentosDe()).length;
    const contenido = await archivo([fila({ 1: 'Embargo común' }), fila({ 13: 'No' }), fila({ 3: 31, 13: 'Sí' })]);

    const respuesta = await subir(cuenta.propietario, contenido, false);

    expect(respuesta.cuerpo.guardado).toBe(false);
    const filas = respuesta.cuerpo.errores.map((e: { fila: number }) => e.fila);
    expect(filas).toContain(2);
    expect(filas).toContain(3);
    expect(await descuentosDe()).toHaveLength(antes);
  });

  it('una deuda con el patrono sin monto total marca la fila y no guarda nada (§31.6 1)', async () => {
    const antes = (await descuentosDe()).length;
    const contenido = await archivo([fila({ 1: 'Deuda con el patrono', 5: null })]);

    const respuesta = await subir(cuenta.propietario, contenido, false);

    expect(respuesta.cuerpo.guardado).toBe(false);
    expect(respuesta.cuerpo.errores).toHaveLength(1);
    expect(respuesta.cuerpo.errores[0]).toMatchObject({ fila: 2 });
    expect(await descuentosDe()).toHaveLength(antes);
  });

  it('un embargo con «En la liquidación» vacía, o que no va con su forma, da error en su fila y columna (PL-8f)', async () => {
    const antes = (await descuentosDe()).length;
    const sinTopePorMes = deEmbargo({ 14: 'Solo lo que falte de la cuota del mes' });

    const respuesta = await subir(cuenta.propietario, await archivo([deEmbargo(), sinTopePorMes]), false);

    expect(respuesta.cuerpo.guardado).toBe(false);
    expect(respuesta.cuerpo.errores).toEqual([
      expect.objectContaining({ fila: 2, columna: 'En la liquidación' }),
      expect.objectContaining({ fila: 3, columna: 'En la liquidación' }),
    ]);
    expect(await descuentosDe()).toHaveLength(antes);
  });

  it('importa la medida, el monto ordenado y la indemnización de un embargo de alimentos (PL-8f)', async () => {
    // Con «No lo dice» (PL-EMB-1) se guarda sin receptor y la orden queda vigente.
    const orden = deEmbargo({ 14: 'Monto ordenado', 15: 500, 16: 'Sí', 25: 'No lo dice' });

    const ensayo = await subir(cuenta.propietario, await archivo([orden]), true);
    const real = await subir(cuenta.propietario, await archivo([orden]), false);

    expect(ensayo.cuerpo, JSON.stringify(ensayo.cuerpo)).toMatchObject({ guardado: false, errores: [] });
    expect(real.cuerpo, JSON.stringify(real.cuerpo)).toMatchObject({ guardado: true, filas: 1 });
    const importado = (await descuentosDe()).find((d) => d.clase === 'embargo_alimentos');
    expect(importado).toMatchObject({
      enLaLiquidacion: 'monto_ordenado',
      montoEnLaLiquidacion: '500.00',
      alcanzaIndemnizacion: true,
      estado: 'vigente',
      orden: { entregaOrdenada: 'no_lo_dice', receptorOrdenado: null },
    });
  });

  it('avisa en su fila de la orden notificada antes de su fecha de inicio, sin impedir importar', async () => {
    const respuesta = await subir(
      cuenta.propietario,
      await archivo([fila({ 19: 'A-AVISO' }), deEmbargo({ 14: 'No alcanza la liquidación' })]),
      true,
    );

    expect(respuesta.cuerpo.errores, JSON.stringify(respuesta.cuerpo)).toEqual([]);
    expect(respuesta.cuerpo.avisos).toEqual([
      expect.objectContaining({
        fila: 3,
        columna: 'Empieza el',
        mensaje: expect.stringContaining('antes de la fecha'),
      }),
    ]);
  });

  it('una deuda con el patrono entra con su subtipo y su constancia, y sin ellos se rechaza la fila', async () => {
    const antes = (await descuentosDe()).length;
    const completa = fila({ 1: 'Deuda con el patrono', 17: 'Préstamo', 18: 'Documento firmado', 19: 'P-77' });
    const sinConstancia = fila({ 1: 'Deuda con el patrono' });

    const rechazada = await subir(cuenta.propietario, await archivo([sinConstancia]), false);
    const aceptada = await subir(cuenta.propietario, await archivo([completa]), false);

    expect(rechazada.cuerpo).toMatchObject({ guardado: false });
    expect(rechazada.cuerpo.errores).toHaveLength(1);
    expect(aceptada.cuerpo, JSON.stringify(aceptada.cuerpo)).toMatchObject({ guardado: true, filas: 1 });
    const deudas = (await descuentosDe()) as unknown as Array<Record<string, unknown>>;
    expect(deudas).toHaveLength(antes + 1);
    expect(deudas.find((d) => d.constanciaNumero === 'P-77')).toMatchObject({
      subtipoDeDeuda: 'prestamo',
      constanciaTipo: 'documento_firmado',
    });
  });

  it('bajar la plantilla, exportar e importar piden también ver montos y ver embargos', async () => {
    const sinEmbargos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Excel',
      apellidos: 'Sin embargos',
      permisos: [
        'planilla.descuentos.ver',
        'planilla.descuentos.importar',
        'planilla.descuentos.exportar',
        'planilla.montos.ver',
      ],
    });

    expect((await sinEmbargos.get(`${RUTA}/plantilla`)).estado).toBe(403);
    expect((await sinEmbargos.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await subir(sinEmbargos, await archivo([fila()]), true)).estado).toBe(403);
  });
});
