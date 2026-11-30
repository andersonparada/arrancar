import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/empresas';
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

/** Lo que `preparar_empresa` deja en una empresa: funciones, caja directa y numeraciones de los recibos. */
async function loQueDejoPrepararEmpresa(empresaId: string) {
  const [funciones, cajas, numeraciones] = await Promise.all([
    comoPropietario<{ caja: boolean; credito: boolean; cartera: boolean; creado_por: string | null }>(
      'select caja, credito, cartera, creado_por from cuentas_por_cobrar.funciones_de_empresa where empresa_id = $1',
      [empresaId],
    ),
    comoPropietario<{ nombre: string; creado_por: string | null }>(
      `select nombre, creado_por from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'`,
      [empresaId],
    ),
    comoPropietario<{ prefijo: string }>(
      'select prefijo from cuentas_por_cobrar.numeraciones_de_control where empresa_id = $1 order by prefijo',
      [empresaId],
    ),
  ]);
  return { funciones, cajas, numeraciones: numeraciones.map((fila) => fila.prefijo) };
}

const idDelUsuario = async (usuario: string) =>
  (await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [usuario]))[0]!.id;

/** La plantilla de empresas con una fila: los valores se ponen por el título de su columna. */
async function libroConUnaFila(usuario: ClienteApi, valores: Record<string, unknown>): Promise<Buffer> {
  const plantilla = (await usuario.get(`${RUTA}/plantilla`)).cuerpo as Buffer;
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(plantilla as unknown as ExcelJS.Buffer);
  const hoja = libro.worksheets[0]!;
  hoja.getRow(1).eachCell((celda, columna) => {
    const valor = valores[String(celda.value).replace(/\s*\*$/, '')];
    if (valor !== undefined) hoja.getRow(2).getCell(columna).value = valor as ExcelJS.CellValue;
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

const importar = (usuario: ClienteApi, contenido: Buffer, ensayo: boolean) =>
  usuario.subirImagen('POST', `${RUTA}/importar?ensayo=${ensayo}`, {
    nombreArchivo: 'empresas.xlsx',
    tipoMime: TIPO_EXCEL,
    contenido,
  });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Preparar empresa', usuario: 'prepararempresa' });
});

describe('cada empresa nace con lo que Ventas y cobros necesita', () => {
  it('el alta de la cuenta crea exactamente una fila de funciones, una caja directa y los recibos, a nombre de soporte', async () => {
    const soporte = await idDelUsuario('supergod');

    const preparada = await loQueDejoPrepararEmpresa(cuenta.empresaId);

    expect(preparada.funciones).toEqual([{ caja: false, credito: true, cartera: true, creado_por: soporte }]);
    expect(preparada.cajas).toEqual([{ nombre: 'Venta directa', creado_por: soporte }]);
    expect(preparada.numeraciones).toEqual(['RC', 'RP']);
  });

  it('registrar una empresa desde el formulario también, a nombre de quien la registra', async () => {
    const creada = await cuenta.propietario.post(RUTA, { nombre: 'Segunda empresa' });
    const propietario = await idDelUsuario(cuenta.usuario);

    const preparada = await loQueDejoPrepararEmpresa(creada.cuerpo.id);

    expect(creada.estado).toBe(201);
    expect(preparada.funciones).toEqual([{ caja: false, credito: true, cartera: true, creado_por: propietario }]);
    expect(preparada.cajas).toEqual([{ nombre: 'Venta directa', creado_por: propietario }]);
    expect(preparada.numeraciones).toEqual(['RC', 'RP']);
  });

  it('importar empresas desde Excel: el ensayo no deja nada y lo guardado, una sola vez', async () => {
    const libro = await libroConUnaFila(cuenta.propietario, { Nombre: 'Empresa por Excel', Activa: 'Sí' });

    const ensayo = await importar(cuenta.propietario, libro, true);
    const guardada = await importar(cuenta.propietario, libro, false);
    const empresas = await comoPropietario<{ id: string }>(
      `select id from core.empresas where nombre = 'Empresa por Excel'`,
      [],
    );
    const preparada = await loQueDejoPrepararEmpresa(empresas[0]!.id);

    expect(ensayo.cuerpo).toMatchObject({ guardado: false, errores: [] });
    expect(guardada.cuerpo).toMatchObject({ guardado: true });
    expect(empresas).toHaveLength(1);
    expect(preparada.funciones).toHaveLength(1);
    expect(preparada.cajas).toHaveLength(1);
    expect(preparada.numeraciones).toEqual(['RC', 'RP']);
  });

  it('toda empresa de la cuenta tiene exactamente una caja directa y una fila de funciones', async () => {
    const faltantes = await comoPropietario<{ nombre: string }>(
      `select e.nombre from core.empresas e where e.cuenta_id = $1
         and ((select count(*) from cuentas_por_cobrar.cajas c where c.empresa_id = e.id and c.clase = 'directa') <> 1
           or (select count(*) from cuentas_por_cobrar.funciones_de_empresa f where f.empresa_id = e.id) <> 1)`,
      [cuenta.cuentaId],
    );

    expect(faltantes).toEqual([]);
  });
});
