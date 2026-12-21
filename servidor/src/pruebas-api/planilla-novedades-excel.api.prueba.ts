import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, RUTA_DE_NOVEDADES as RUTA, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ENCABEZADOS = ['Persona', 'Concepto', 'Fecha del pago', 'Monto', 'Período de la prestación', 'Observaciones'];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let codigo: string;
let aguinaldo: string;
let bono14: string;

/** Un `.xlsx` con los encabezados de la plantilla y las filas dadas. */
async function archivo(filas: unknown[][]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Novedades');
  hoja.addRow(ENCABEZADOS);
  filas.forEach((fila) => hoja.addRow(fila));
  return Buffer.from(await libro.xlsx.writeBuffer());
}

const dia = (anio: number, mes: number, diaDelMes: number) => new Date(Date.UTC(anio, mes - 1, diaDelMes));

const fila = (cambios: Record<number, unknown> = {}) => {
  const base: unknown[] = [codigo, 'Aguinaldo', dia(2026, 12, 15), 1500, null, 'Del Excel'];
  Object.entries(cambios).forEach(([indice, valor]) => (base[Number(indice)] = valor));
  return base;
};

const subir = (usuario: ClienteApi, contenido: Buffer, ensayo: boolean) =>
  usuario.subirImagen('POST', `${RUTA}/importar?ensayo=${ensayo}`, {
    nombreArchivo: 'novedades.xlsx',
    tipoMime: TIPO_XLSX,
    contenido,
  });

const guardadas = async () =>
  comoPropietario<{ concepto_id: string; monto: string; periodo_de_prestacion: string; planilla_id: string | null }>(
    `select concepto_id, monto, periodo_de_prestacion::text as periodo_de_prestacion, planilla_id
       from planilla.novedades where trabajador_id = $1 and observaciones = 'Del Excel' order by fecha`,
    [escenario.trabajadorId],
  );

beforeAll(async () => {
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
});

describe('Excel de novedades de aguinaldo y Bono 14', () => {
  it('el ensayo revisa y no guarda; al confirmar, el período vacío se propone según la fecha y el concepto', async () => {
    const contenido = await archivo([
      fila(),
      fila({ 1: 'BONO_14', 2: dia(2026, 7, 10), 3: 800 }),
      fila({ 2: dia(2026, 3, 4), 3: 100, 4: dia(2024, 12, 1) }),
    ]);

    const ensayo = await subir(cuenta.propietario, contenido, true);
    expect(ensayo.cuerpo, JSON.stringify(ensayo.cuerpo)).toMatchObject({ guardado: false, errores: [] });
    expect(await guardadas()).toHaveLength(0);

    const real = await subir(cuenta.propietario, contenido, false);
    expect(real.cuerpo, JSON.stringify(real.cuerpo)).toMatchObject({ guardado: true, filas: 3 });
    const filas = await guardadas();
    expect(filas.map((f) => [f.monto, f.periodo_de_prestacion, f.planilla_id])).toEqual([
      ['100.00', '2024-12-01', null],
      ['800.00', '2025-07-01', null],
      ['1500.00', '2025-12-01', null],
    ]);
    expect(filas[1]!.concepto_id).toBe(bono14);
    expect(filas[2]!.concepto_id).toBe(aguinaldo);
  });

  it('cada pago importado deja su rastro en la auditoría', async () => {
    const rastro = await comoPropietario<{ n: string }>(
      `select count(*)::text as n from core.auditoria where recurso = 'planilla.novedades' and accion = 'crear'`,
      [],
    );
    expect(Number(rastro[0]!.n)).toBeGreaterThanOrEqual(3);
  });

  it('exportar lleva a la persona y el concepto por su nombre, el monto y el período', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(exportado.estado).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(exportado.cuerpo as unknown as ExcelJS.Buffer);
    const hoja = libro.getWorksheet('Novedades de aguinaldo y Bono 14') ?? libro.worksheets[0]!;
    const celdas = hoja.getRows(1, hoja.rowCount)!.flatMap((f) => (f.values as unknown[]).slice(1));
    expect(celdas).toContain('Aguinaldo');
    expect(celdas).toContain('Bono 14');
    expect(celdas).toContain(1500);
  });

  it('un concepto que no es de aguinaldo ni de Bono 14, un período equivocado o un monto en cero marcan la fila y no guardan nada', async () => {
    const antes = (await guardadas()).length;
    const contenido = await archivo([
      fila({ 1: 'Bono único' }),
      fila({ 4: dia(2025, 7, 1) }),
      fila({ 3: 0 }),
      fila({ 2: dia(2026, 12, 20) }),
    ]);

    const respuesta = await subir(cuenta.propietario, contenido, false);

    expect(respuesta.cuerpo.guardado).toBe(false);
    const filas = respuesta.cuerpo.errores.map((e: { fila: number }) => e.fila);
    expect(filas).toEqual(expect.arrayContaining([2, 3, 4]));
    expect(filas).not.toContain(5);
    expect(await guardadas()).toHaveLength(antes);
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

    expect((await sinMontos.get(`${RUTA}/plantilla`)).estado).toBe(403);
    expect((await sinMontos.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await subir(sinMontos, await archivo([fila()]), true)).estado).toBe(403);
    expect((await sinImportar.get(`${RUTA}/plantilla`)).estado).toBe(403);
    expect((await sinImportar.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await subir(sinImportar, await archivo([fila()]), true)).estado).toBe(403);
  });
});
