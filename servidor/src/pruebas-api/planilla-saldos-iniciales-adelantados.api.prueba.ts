/**
 * GOCE-0: los días de vacaciones ya gozados por adelantado en el saldo inicial: opcionales al cargar, corregibles, en el
 * Excel como columna aparte de los pendientes y fijos con la carga cerrada.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  rastroDe,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const SALDOS = '/api/planilla/saldos-iniciales';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const COLUMNA =
  'Días de vacaciones ya gozados por adelantado (hasta el corte, del año sin cumplir; no los reste de los pendientes; ejemplo: 5)';
const CONFIRMADOS = { aguinaldoPendienteEnCeroConfirmado: true, bono14PendienteEnCeroConfirmado: true };
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let primero: { id: string; codigo: string };
let segundo: { id: string; codigo: string };
let saldoId: string;

async function darDeAlta() {
  const terceroId = await nuevaPersona(cuenta);
  const relacion = { fechaDeInicio: '2025-06-02', fechaDeFinEstimada: '2026-12-31' };
  const alta = altaDeTrabajador({ ...escenario, terceroId }, { relacion });
  const respuesta = await cuenta.propietario.post('/api/planilla/trabajadores', alta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const { id, codigo } = respuesta.cuerpo.trabajador;
  return { id: id as string, codigo: codigo as string };
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Adelantos PL', usuario: 'propietarioadelantospl', modulos });
  escenario = await prepararEscenario(cuenta);
  primero = await darDeAlta();
  segundo = await darDeAlta();
  const fijada = await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: '2026-03-01',
  });
  expect(fijada.estado).toBe(200);
});

const corregir = (datos: Record<string, unknown>) =>
  cuenta.propietario.put(`${SALDOS}/${saldoId}`, {
    diasDeVacacionesPendientes: '7.50',
    ...CONFIRMADOS,
    ...datos,
  });

describe('días gozados por adelantado en el saldo inicial', () => {
  it('sin el dato queda vacío; corregido se guarda aparte de los pendientes y queda en la auditoría', async () => {
    const cargado = await cuenta.propietario.post(SALDOS, { trabajadorId: primero.id, ...CONFIRMADOS });
    expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(201);
    expect(cargado.cuerpo.diasGozadosACuenta).toBeNull();
    saldoId = cargado.cuerpo.id;

    const con = await corregir({ diasGozadosACuenta: '5' });
    expect(con.cuerpo).toMatchObject({ diasGozadosACuenta: '5.00', diasDeVacacionesPendientes: '7.50' });
    expect((await corregir({ diasGozadosACuenta: '-1' })).cuerpo.error.codigo).toBe('saldo_inicial_invalido');
    expect((await corregir({ diasGozadosACuenta: '1000' })).cuerpo.error.codigo).toBe('saldo_inicial_invalido');
    expect((await corregir({})).cuerpo.diasGozadosACuenta).toBeNull();
    const rastro = await rastroDe('planilla.saldos-iniciales', saldoId);
    expect(rastro.at(-1)?.anterior).toMatchObject({ diasGozadosACuenta: '5.00' });
  });

  it('se importa del Excel en su columna y sale al exportar', async () => {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('Saldos iniciales de planilla');
    const confirmaciones = ['aguinaldo', 'Bono 14'].map(
      (nombre) => `Confirmo ${nombre} pendiente en Q0 (pagado en su totalidad)`,
    );
    hoja.addRow(['Trabajador', COLUMNA, ...confirmaciones]);
    hoja.addRow([segundo.codigo, 3.5, 'Sí', 'Sí']);
    const contenido = Buffer.from(await libro.xlsx.writeBuffer());

    const importado = await cuenta.propietario.subirImagen('POST', `${SALDOS}/importar?ensayo=false`, {
      nombreArchivo: 'saldos.xlsx',
      tipoMime: TIPO_XLSX,
      contenido,
    });

    expect(importado.estado, JSON.stringify(importado.cuerpo)).toBe(200);
    const lista = (await cuenta.propietario.get(SALDOS)).cuerpo;
    expect(lista.find((s: { trabajadorId: string }) => s.trabajadorId === segundo.id)).toMatchObject({
      diasGozadosACuenta: '3.50',
      diasDeVacacionesPendientes: '0.00',
    });
    expect((await cuenta.propietario.get(`${SALDOS}/exportar`)).estado).toBe(200);
  });

  it('con la carga cerrada no se corrige', async () => {
    const cerrada = await cuenta.propietario.post(`/api/empresas/${cuenta.empresaId}/carga-inicial/cerrar`, {
      motivo: 'Carga revisada',
    });
    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBe(200);

    expect((await corregir({ diasGozadosACuenta: '2' })).cuerpo.error.codigo).toBe('carga_inicial_cerrada');
  });
});
