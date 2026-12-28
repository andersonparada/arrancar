import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  crearPlanillaDeLaSemana,
  prepararPlanilla,
  RUTA_DE_NOVEDADES as RUTA,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ENCABEZADOS = [
  'Persona',
  'Concepto',
  'Fecha del pago',
  'Monto',
  'Período de la prestación',
  'Observaciones',
  'Planilla',
];
/** Las semanas de diciembre de 2026 (la 41 es del 14 al 20): cada prueba usa la suya. */
const SEMANA = { importacion: 41, repetidos: 42, avisos: 43, otras: 44 };
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let codigo: string;
let aguinaldo: string;
let bono14: string;
let planillaDeImportacion: { id: string; numero: number };

/** Un `.xlsx` con los encabezados de la plantilla y las filas dadas. */
async function archivo(filas: unknown[][]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Novedades');
  hoja.addRow(ENCABEZADOS);
  filas.forEach((fila) => hoja.addRow(fila));
  return Buffer.from(await libro.xlsx.writeBuffer());
}

const dia = (anio: number, mes: number, diaDelMes: number) => new Date(Date.UTC(anio, mes - 1, diaDelMes));

/** Una fila de aguinaldo del martes 15 de diciembre (semana 41); se cambian las columnas por su posición. */
const fila = (cambios: Record<number, unknown> = {}) => {
  const base: unknown[] = [codigo, 'Aguinaldo', dia(2026, 12, 15), 1500, null, 'Del Excel', null];
  Object.entries(cambios).forEach(([indice, valor]) => (base[Number(indice)] = valor));
  return base;
};

const rutaDeLaPlanilla = (planillaId: string) => `${RUTA_DE_PLANILLAS}/${planillaId}/novedades-excel`;

const subir = (usuario: ClienteApi, datos: { planillaId: string; contenido: Buffer; ensayo: boolean }) =>
  usuario.subirImagen('POST', `${rutaDeLaPlanilla(datos.planillaId)}/importar?ensayo=${datos.ensayo}`, {
    nombreArchivo: 'novedades.xlsx',
    tipoMime: TIPO_XLSX,
    contenido: datos.contenido,
  });

const planillaDeLaSemana = (n: number) => crearPlanillaDeLaSemana(cuenta, escenario, n);

const guardadas = async (desde: string, hasta: string) =>
  comoPropietario<{ concepto_id: string; monto: string; periodo_de_prestacion: string; planilla_id: string | null }>(
    `select concepto_id, monto, periodo_de_prestacion::text as periodo_de_prestacion, planilla_id
       from planilla.novedades
      where trabajador_id = $1 and observaciones = 'Del Excel' and fecha between $2 and $3 order by fecha, monto`,
    [escenario.trabajadorId, desde, hasta],
  );

type Problema = { fila: number; columna: string | null; mensaje: string };

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Novedades Excel',
    usuario: 'propietarionovedadesexcel',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  codigo = (await cuenta.propietario.get(`/api/planilla/trabajadores/${escenario.trabajadorId}`)).cuerpo.trabajador
    .codigo;
  const conceptos = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  aguinaldo = conceptos.find((c) => c.codigo === 'AGUINALDO')!.id;
  bono14 = conceptos.find((c) => c.codigo === 'BONO_14')!.id;
  planillaDeImportacion = await planillaDeLaSemana(SEMANA.importacion);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

describe('Excel de novedades de aguinaldo y Bono 14 en la planilla', () => {
  it('el ensayo revisa y no guarda; al confirmar, las filas quedan en la planilla con el período propuesto y se ven en su pestaña', async () => {
    const planillaId = planillaDeImportacion.id;
    const contenido = await archivo([
      fila(),
      fila({ 1: 'BONO_14', 2: dia(2026, 12, 16), 3: 800 }),
      fila({ 2: dia(2026, 12, 17), 3: 100, 4: dia(2024, 12, 1) }),
    ]);

    const ensayo = await subir(cuenta.propietario, { planillaId, contenido, ensayo: true });
    expect(ensayo.cuerpo, JSON.stringify(ensayo.cuerpo)).toMatchObject({ guardado: false, errores: [] });
    expect(await guardadas('2026-12-14', '2026-12-20')).toHaveLength(0);

    const real = await subir(cuenta.propietario, { planillaId, contenido, ensayo: false });
    expect(real.cuerpo, JSON.stringify(real.cuerpo)).toMatchObject({ guardado: true, filas: 3 });
    const filas = await guardadas('2026-12-14', '2026-12-20');
    expect(filas.map((f) => [f.monto, f.periodo_de_prestacion])).toEqual([
      ['1500.00', '2025-12-01'],
      ['800.00', '2026-07-01'],
      ['100.00', '2024-12-01'],
    ]);
    expect(filas[0]!.concepto_id).toBe(aguinaldo);
    expect(filas[1]!.concepto_id).toBe(bono14);
    const enLaPestana = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`)).cuerpo;
    expect(enLaPestana).toHaveLength(3);
  });

  it('cada pago importado deja su rastro en la auditoría', async () => {
    const rastro = await comoPropietario<{ n: string }>(
      `select count(*)::text as n from core.auditoria where recurso = 'planilla.novedades' and accion = 'crear'`,
      [],
    );
    expect(Number(rastro[0]!.n)).toBeGreaterThanOrEqual(3);
  });

  it('volver a importar el archivo exportado marca todas las filas como repetidas', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);
    expect(exportado.estado).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(exportado.cuerpo as unknown as ExcelJS.Buffer);
    const hoja = libro.worksheets[0]!;
    const celdas = hoja.getRows(1, hoja.rowCount)!.flatMap((f) => (f.values as unknown[]).slice(1));
    expect(celdas).toEqual(expect.arrayContaining(['Aguinaldo', 'Bono 14', 1500, 'Planilla', 'Estado']));
    expect(celdas).toContain('Pendiente de calcular');

    const respuesta = await subir(cuenta.propietario, {
      planillaId: planillaDeImportacion.id,
      contenido: exportado.cuerpo as unknown as Buffer,
      ensayo: true,
    });

    expect(respuesta.cuerpo.guardado).toBe(false);
    const errores = respuesta.cuerpo.errores as Problema[];
    expect(errores.map((e) => e.fila)).toEqual([2, 3, 4]);
    expect(errores[0]!.mensaje).toContain('pago igual');
  });

  it('una fila con la columna Planilla llena ya está registrada: no se vuelve a cargar', async () => {
    const respuesta = await subir(cuenta.propietario, {
      planillaId: planillaDeImportacion.id,
      contenido: await archivo([fila({ 6: planillaDeImportacion.numero })]),
      ensayo: true,
    });

    const errores = respuesta.cuerpo.errores as Problema[];
    expect(errores).toHaveLength(1);
    expect(errores[0]).toMatchObject({ fila: 2, columna: 'Planilla' });
    expect(errores[0]!.mensaje).toContain(`planilla ${planillaDeImportacion.numero}`);
  });

  it('la misma fila dos veces en un archivo da error en la repetida; las dos mitades con fechas distintas se aceptan', async () => {
    const { id: planillaId } = await planillaDeLaSemana(SEMANA.repetidos);
    const repetida = await archivo([fila({ 2: dia(2026, 12, 22) }), fila({ 2: dia(2026, 12, 22) })]);
    const mitades = await archivo([fila({ 2: dia(2026, 12, 22), 3: 750 }), fila({ 2: dia(2026, 12, 23), 3: 750 })]);

    const conRepetida = await subir(cuenta.propietario, { planillaId, contenido: repetida, ensayo: true });
    const conMitades = await subir(cuenta.propietario, { planillaId, contenido: mitades, ensayo: true });

    expect((conRepetida.cuerpo.errores as Problema[]).map((e) => e.fila)).toEqual([3]);
    expect(conMitades.cuerpo).toMatchObject({ guardado: false, errores: [] });
  });

  it('un anticipo, un pago tardío y un período antiguo dan su aviso en la fila y la columna del período', async () => {
    const { id: planillaId } = await planillaDeLaSemana(SEMANA.avisos);
    const contenido = await archivo([
      fila({ 2: dia(2026, 12, 29), 4: dia(2026, 12, 1) }),
      fila({ 2: dia(2026, 12, 30), 4: dia(2024, 12, 1) }),
    ]);

    const respuesta = await subir(cuenta.propietario, { planillaId, contenido, ensayo: true });

    expect(respuesta.cuerpo.errores).toEqual([]);
    const avisos = respuesta.cuerpo.avisos as Problema[];
    const delPeriodo = avisos.filter((a) => a.columna === 'Período de la prestación');
    expect(delPeriodo.filter((a) => a.fila === 2).map((a) => a.mensaje)).toEqual([expect.stringContaining('anticipo')]);
    expect(delPeriodo.filter((a) => a.fila === 3).map((a) => a.mensaje)).toEqual([
      expect.stringContaining('plazo que fija la ley'),
      expect.stringContaining('más viejo'),
    ]);
    // El período viejo es anterior a su ingreso: corresponde Q0.00.
    expect(avisos.filter((a) => a.columna !== 'Período de la prestación')).toEqual([
      {
        fila: 3,
        columna: 'Monto',
        mensaje: expect.stringContaining('después de este período: no le corresponde aguinaldo de él (Q0.00)'),
      },
    ]);
  });

  it('una fecha anterior a la planilla remite a la complementaria y una posterior se rechaza, cada una en su fila', async () => {
    const { id: planillaId } = await planillaDeLaSemana(SEMANA.otras);
    const contenido = await archivo([
      fila({ 2: dia(2027, 1, 6) }),
      fila({ 2: dia(2026, 11, 20) }),
      fila({ 2: dia(2027, 1, 20) }),
    ]);

    const respuesta = await subir(cuenta.propietario, { planillaId, contenido, ensayo: false });

    expect(respuesta.cuerpo.guardado).toBe(false);
    const errores = respuesta.cuerpo.errores as Problema[];
    expect(errores.map((e) => e.fila)).toEqual([3, 4]);
    expect(errores[0]!.mensaje).toContain('complementaria');
    expect(errores[0]!.mensaje).toContain('aguinaldo_pagado_del_periodo');
    expect(await guardadas('2027-01-01', '2027-02-01')).toHaveLength(0);
  });

  it('un concepto que no es de aguinaldo ni de Bono 14 o un monto en cero marcan la fila', async () => {
    const { id: planillaId } = await planillaDeLaSemana(SEMANA.otras + 1);
    const contenido = await archivo([
      fila({ 1: 'Bono único', 2: dia(2027, 1, 13) }),
      fila({ 3: 0, 2: dia(2027, 1, 13) }),
    ]);

    const respuesta = await subir(cuenta.propietario, { planillaId, contenido, ensayo: false });

    expect(respuesta.cuerpo.guardado).toBe(false);
    expect((respuesta.cuerpo.errores as Problema[]).map((e) => e.fila)).toEqual([2, 3]);
  });

  it('las filas importadas entran al calcular la planilla; ya calculada, no admite importar y el archivo se rechaza entero', async () => {
    const { id: planillaId, numero } = planillaDeImportacion;

    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
    const tomadas = await guardadas('2026-12-14', '2026-12-20');
    expect(tomadas.every((f) => f.planilla_id === planillaId)).toBe(true);

    const rechazada = await subir(cuenta.propietario, {
      planillaId,
      contenido: await archivo([fila({ 2: dia(2026, 12, 18), 3: 10 })]),
      ensayo: false,
    });
    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('planilla_no_editable');

    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(exportado.cuerpo as unknown as ExcelJS.Buffer);
    const celdas = libro.worksheets[0]!.getRows(1, 5)!.flatMap((f) => (f.values as unknown[]).slice(1));
    expect(celdas).toContain(numero);
  });

  it('bajar la plantilla, exportar e importar piden su permiso y además ver montos', async () => {
    const permisos = ['planilla.novedades.ver', 'planilla.novedades.importar', 'planilla.novedades.exportar'];
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Montos',
      apellidos: 'Sin permiso',
      permisos,
    });
    const sinImportar = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Importar',
      apellidos: 'Sin permiso',
      permisos: ['planilla.novedades.ver', 'planilla.montos.ver'],
    });
    const planillaId = planillaDeImportacion.id;
    const contenido = await archivo([fila()]);

    expect((await sinMontos.get(`${rutaDeLaPlanilla(planillaId)}/plantilla`)).estado).toBe(403);
    expect((await sinMontos.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await subir(sinMontos, { planillaId, contenido, ensayo: true })).estado).toBe(403);
    expect((await sinImportar.get(`${rutaDeLaPlanilla(planillaId)}/plantilla`)).estado).toBe(403);
    expect((await sinImportar.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await subir(sinImportar, { planillaId, contenido, ensayo: true })).estado).toBe(403);
  });
});
