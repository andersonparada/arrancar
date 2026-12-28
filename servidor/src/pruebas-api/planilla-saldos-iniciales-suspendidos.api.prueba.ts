/**
 * PL-20a-1: los días suspendidos del saldo inicial (nulos si nadie los declaró, con su tope y por Excel) y la primera
 * planilla, que puede empezar el día de inicio de la empresa.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const SALDOS = '/api/planilla/saldos-iniciales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let trabajadorId: string;
let codigo: string;
let saldoId: string;

const montos = {
  ordinarioDesdeDic: '3000.00',
  ordinarioDesdeJul: '3000.00',
  aguinaldoPendienteEnCeroConfirmado: true,
  bono14PendienteEnCeroConfirmado: true,
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Saldos suspendidos',
    usuario: 'propietariosuspendidos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  const alta = altaDeTrabajador(
    { ...escenario, terceroId: await nuevaPersona(cuenta) },
    { relacion: { fechaDeInicio: '2025-06-02', fechaDeFinEstimada: '2026-12-31' } },
  );
  ({ id: trabajadorId, codigo } = (
    await cuenta.propietario.post('/api/planilla/trabajadores', alta)
  ).cuerpo.trabajador);
  await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, { fechaDeInicio: '2026-03-01' });
});

describe('días suspendidos del saldo inicial', () => {
  it('sin declararlos quedan nulos, cero es cero, y no pasan de los días entre el período y el corte', async () => {
    const creado = await cuenta.propietario.post(SALDOS, { trabajadorId, ...montos });
    saldoId = creado.cuerpo.id;

    const demasiados = await cuenta.propietario.put(`${SALDOS}/${saldoId}`, {
      ...montos,
      diasSuspendidosDesdeDic: '91',
    });
    const declarados = await cuenta.propietario.put(`${SALDOS}/${saldoId}`, {
      ...montos,
      diasSuspendidosDesdeDic: '90',
      diasSuspendidosDesdeJul: '0',
    });

    expect(creado.cuerpo).toMatchObject({ diasSuspendidosDesdeDic: null, diasSuspendidosDesdeJul: null });
    expect(demasiados.cuerpo.error.codigo).toBe('saldo_inicial_invalido');
    expect(demasiados.cuerpo.error.mensaje).toContain('no puede pasar de 90');
    expect(declarados.cuerpo).toMatchObject({ diasSuspendidosDesdeDic: '90.00', diasSuspendidosDesdeJul: '0.00' });
  });

  it('no admite decimales: lo dice en el campo', async () => {
    const respuesta = await cuenta.propietario.put(`${SALDOS}/${saldoId}`, {
      ...montos,
      diasSuspendidosDesdeJul: '30.50',
    });

    expect(respuesta.estado).toBe(400);
    expect(JSON.stringify(respuesta.cuerpo.error.detalles)).toContain('Escriba días completos, sin decimales');
  });

  it('en el Excel, los decimales se señalan en su fila', async () => {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('Saldos iniciales de planilla');
    hoja.addRow(['Trabajador', 'Días suspendidos desde el 1 de julio (de calendario; vacío: sin revisar)']);
    hoja.addRow([codigo, 12.5]);

    const ensayo = await cuenta.propietario.subirImagen('POST', `${SALDOS}/importar?ensayo=true`, {
      nombreArchivo: 'saldos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: Buffer.from(await libro.xlsx.writeBuffer()),
    });

    expect(JSON.stringify(ensayo.cuerpo)).toContain('Escriba días completos, sin decimales');
  });
});

describe('primera planilla', () => {
  it('puede empezar el día de inicio de la empresa; ningún otro recorte', async () => {
    const nueva = (desde: string) =>
      cuenta.propietario.post('/api/planilla/planillas', {
        grupoDePagoId: escenario.grupoDePagoId,
        desde,
        hasta: '2026-03-01',
      });
    const sugerida = await cuenta.propietario.get(
      `/api/planilla/planillas/sugerencia?grupoDePagoId=${escenario.grupoDePagoId}`,
    );

    const antes = await nueva('2026-02-28');
    const primera = await nueva('2026-03-01');

    expect(sugerida.cuerpo.inicioDeLaEmpresa).toBe('2026-03-01');
    expect(antes.cuerpo.error.codigo).toBe('periodo_fuera_del_grupo');
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(primera.cuerpo).toMatchObject({ desde: '2026-03-01', hasta: '2026-03-01' });
  });
});
