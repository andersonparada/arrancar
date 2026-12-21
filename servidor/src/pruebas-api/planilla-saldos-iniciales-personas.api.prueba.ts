/**
 * Saldos iniciales de planilla (PL-13), correcciones de la revisión: quien terminó su relación después del corte sigue
 * recibiendo saldo, y la ficha con saldo inicial no se elimina en silencio.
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
const TRABAJADORES = '/api/planilla/trabajadores';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let activo: { id: string; codigo: string };
let terminadoDespues: { id: string; codigo: string };
let terminadoAntes: { id: string; codigo: string };
let posterior: { id: string; codigo: string };
let saldoId: string;

async function darDeAlta(fechaDeInicio: string, fechaDeFin?: string) {
  const persona = await nuevaPersona(cuenta);
  const alta = altaDeTrabajador(
    { ...escenario, terceroId: persona },
    { relacion: { fechaDeInicio, fechaDeFinEstimada: '2026-12-31' } },
  );
  const respuesta = await cuenta.propietario.post(TRABAJADORES, alta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const { id, codigo } = respuesta.cuerpo.trabajador;
  if (fechaDeFin) {
    const fin = await cuenta.propietario.post(`${TRABAJADORES}/${id}/terminar`, {
      fechaDeFin,
      causaDeFin: 'renuncia',
      constaPorEscrito: true,
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
    });
    expect(fin.estado, JSON.stringify(fin.cuerpo)).toBe(200);
  }
  return { id: id as string, codigo: codigo as string };
}

const datos = (trabajadorId: string) => ({
  trabajadorId,
  ordinarioDesdeDic: '1000.00',
  provisionAguinaldo: '80.00',
  aguinaldoPendienteEnCeroConfirmado: true,
  bono14PendienteEnCeroConfirmado: true,
});

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Saldos personas',
    usuario: 'propietariosaldospersonas',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  activo = await darDeAlta('2025-06-02');
  terminadoDespues = await darDeAlta('2025-06-02', '2026-04-30');
  terminadoAntes = await darDeAlta('2025-06-02', '2026-01-31');
  posterior = await darDeAlta('2026-04-01');
  await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, { fechaDeInicio: '2026-03-01' });
});

describe('personas que se pueden elegir', () => {
  it('ofrece a quien trabajaba al corte, activo o ya terminado, y no a quien empezó después o terminó antes', async () => {
    const respuesta = await cuenta.propietario.get(`${SALDOS}/personas`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const ids = respuesta.cuerpo.map((p: { id: string }) => p.id).sort();
    expect(ids).toEqual([activo.id, terminadoDespues.id].sort());
    expect(ids).not.toContain(terminadoAntes.id);
    expect(ids).not.toContain(posterior.id);
  });

  it('quien terminó después del corte recibe su saldo, a mano y por Excel', async () => {
    const manual = await cuenta.propietario.post(SALDOS, datos(terminadoDespues.id));
    expect(manual.estado, JSON.stringify(manual.cuerpo)).toBe(201);
    saldoId = manual.cuerpo.id;

    const libro = new ExcelJS.Workbook();
    libro.addWorksheet('Saldos iniciales de planilla').addRows([
      [
        'Trabajador',
        'Provisión de aguinaldo',
        'Confirmo aguinaldo pendiente en Q0 (pagado en su totalidad)',
        'Confirmo Bono 14 pendiente en Q0 (pagado en su totalidad)',
      ],
      [activo.codigo, 10, 'Sí', 'Sí'],
    ]);
    const importada = await cuenta.propietario.subirImagen('POST', `${SALDOS}/importar?ensayo=false`, {
      nombreArchivo: 'saldos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: Buffer.from(await libro.xlsx.writeBuffer()),
    });
    expect(importada.estado, JSON.stringify(importada.cuerpo)).toBe(200);
    expect((await cuenta.propietario.get(SALDOS)).cuerpo).toHaveLength(2);
  });
});

describe('eliminar la ficha de quien tiene saldo inicial', () => {
  it('se rechaza: primero se elimina el saldo, que deja su auditoría', async () => {
    const rechazada = await cuenta.propietario.delete(`${TRABAJADORES}/${terminadoDespues.id}`);

    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('trabajador_con_registros_que_conservar');
    expect((await cuenta.propietario.get(`${SALDOS}/${saldoId}`)).estado).toBe(200);

    expect((await cuenta.propietario.delete(`${SALDOS}/${saldoId}`)).estado).toBe(204);
    expect((await rastroDe('planilla.saldos-iniciales', saldoId)).map((r) => r.accion)).toEqual(['eliminar']);
    expect((await cuenta.propietario.delete(`${TRABAJADORES}/${terminadoDespues.id}`)).estado).toBe(204);
  });
});

describe('lo pendiente del período anterior en Q0 (§26.7)', () => {
  it('a mano, sin confirmar no se guarda y el error sale en el campo de la confirmación', async () => {
    const sinConfirmar = await cuenta.propietario.post(SALDOS, {
      ...datos(activo.id),
      bono14PendienteEnCeroConfirmado: false,
    });

    expect(sinConfirmar.estado).toBe(400);
    expect(JSON.stringify(sinConfirmar.cuerpo)).toContain('bono14PendienteEnCeroConfirmado');
  });

  it('por Excel, la fila sin confirmación sale con el problema de su columna', async () => {
    const libro = new ExcelJS.Workbook();
    libro.addWorksheet('Saldos iniciales de planilla').addRows([
      ['Trabajador', 'Aguinaldo pendiente del período anterior'],
      [activo.codigo, 0],
    ]);
    const ensayo = await cuenta.propietario.subirImagen('POST', `${SALDOS}/importar?ensayo=true`, {
      nombreArchivo: 'saldos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: Buffer.from(await libro.xlsx.writeBuffer()),
    });

    expect(JSON.stringify(ensayo.cuerpo)).toContain('pagado en su totalidad');
  });
});
