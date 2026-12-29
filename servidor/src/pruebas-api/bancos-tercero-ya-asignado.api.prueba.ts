/**
 * CT-TER-B: lo sin tercero que ya se saldó al asignarlo deja de avisarse en el auxiliar y en la revisión del cierre.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { enlazarRol, prepararEscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';
import type { EscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { exitosa } from './soporte/partidas-con-tercero.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeHechos;
let cuentaBancariaId = '';
let conceptoId = '';

const propietario = () => escenario.cuenta.propietario;

const registrar = (cambios: Record<string, unknown> = {}) =>
  propietario().post('/api/bancos/notas', {
    ...{ cuentaBancariaId, conceptoId, tipo: 'credito', fecha: '2026-03-05', monto: '40.00' },
    ...{ referencia: 'Boleta', beneficiario: null, observaciones: null },
    ...cambios,
  });

const crearCuenta = (codigo: string, nombre: string, pideTercero: boolean) =>
  exitosa(
    propietario().post('/api/contabilidad/cuentas', {
      ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
      ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo', pideTercero },
    }),
    201,
  );

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'terceroyaasignado');
  const banco = await crearCuenta('1.4', 'Banco', false);
  cuentaBancariaId = await crearCuentaBancaria(propietario(), 'Cuenta de marzo');
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaId: banco.id });
});

/** Una cuenta que pide tercero con su concepto; deja el concepto puesto para `registrar`. */
async function cuentaConConcepto(codigo: string, nombre: string) {
  const cuenta = await crearCuenta(codigo, nombre, true);
  const concepto = await exitosa(
    propietario().post('/api/bancos/conceptos', {
      ...{ nombre: `Concepto de ${nombre}`, aplicaA: 'ambos', actividadDeFlujo: 'operacion', grupoDeFlujo: null },
      ...{ esCargoBancario: false, pideDatosDeIntereses: false, admiteFactura: false, activo: true },
    }),
    201,
  );
  await enlazarRol(escenario, { rol: 'concepto_bancario', llave: concepto.id, cuentaId: cuenta.id });
  conceptoId = concepto.id;
  return cuenta;
}

const asignar = (movimientoId: string, terceroId: string | null) =>
  exitosa(propietario().post('/api/bancos/notas/asignar-tercero', { asignaciones: [{ movimientoId, terceroId }] }));

const auxiliarDe = (cuentaId: string, desde: string, hasta: string) =>
  exitosa(
    propietario().get(
      `/api/contabilidad/reportes/auxiliar-por-tercero?desde=${desde}&hasta=${hasta}&cuentaId=${cuentaId}`,
    ),
  );

const avisoDelMes = async (mes: number) => {
  const revision = await exitosa(propietario().post(`/api/contabilidad/periodos/2026/${mes}/revision`));
  return revision.hallazgos
    .filter((h: any) => h.codigo === 'lineas_sin_tercero')
    .map((h: any) => h.mensaje)
    .join(' ');
};

describe('lo que ya se asignó deja de avisarse', () => {
  const marzo = async (cuentaId: string) => {
    const auxiliar = await exitosa(
      propietario().get(
        `/api/contabilidad/reportes/auxiliar-por-tercero?desde=2026-03-01&hasta=2026-03-31&cuentaId=${cuentaId}`,
      ),
    );
    const revision = await exitosa(propietario().post('/api/contabilidad/periodos/2026/3/revision'));
    const aviso = revision.hallazgos.find((h: any) => h.codigo === 'lineas_sin_tercero');
    return { sinTercero: auxiliar.sinTercero, aviso: aviso?.mensaje ?? '' };
  };

  it('no quedan ni renglón ni hallazgo; dos documentos opuestos sin tercero sí salen', async () => {
    const cuenta = await cuentaConConcepto('1.6', 'Clientes de marzo');
    const cobro = await exitosa(registrar(), 201);
    expect((await marzo(cuenta.id)).aviso).toContain('1.6 Clientes de marzo');

    await exitosa(
      propietario().post('/api/bancos/notas/asignar-tercero', {
        asignaciones: [{ movimientoId: cobro.id, terceroId: escenario.terceroId }],
      }),
    );

    const asignado = await marzo(cuenta.id);
    expect(asignado.sinTercero).toBeNull();
    expect(asignado.aviso).not.toContain('1.6 Clientes de marzo');

    await exitosa(registrar(), 201);
    await exitosa(registrar({ tipo: 'debito' }), 201);

    const opuestos = await marzo(cuenta.id);
    expect(opuestos.sinTercero).toMatchObject({ debe: '40.00', haber: '40.00', saldoFinal: '0.00' });
    expect(opuestos.aviso).toContain('1.6 Clientes de marzo');
  });
});

describe('asignado en un mes posterior al del movimiento', () => {
  it('el rango posterior muestra el saldo anterior y la línea que lo salda, sin aviso', async () => {
    const cuenta = await cuentaConConcepto('1.7', 'Clientes de enero');
    const cobro = await exitosa(registrar({ fecha: '2026-01-20' }), 201);
    const cierre = await cerrarMes(propietario(), 1, { motivo: 'Cerrar enero para asignar después' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    await asignar(cobro.id, escenario.terceroId);

    const enero = await auxiliarDe(cuenta.id, '2026-01-01', '2026-01-31');
    expect(enero.sinTercero).toMatchObject({ haber: '40.00', saldoFinal: '-40.00', porAsignar: true });
    const febrero = await auxiliarDe(cuenta.id, '2026-02-01', '2026-02-28');
    expect(febrero.sinTercero).toMatchObject({
      ...{ saldoAnterior: '-40.00', debe: '40.00', haber: '0.00', saldoFinal: '0.00', porAsignar: false },
    });
    expect(febrero.sinTercero.movimientos).toHaveLength(1);
    expect(febrero.terceros).toEqual([expect.objectContaining({ haber: '40.00', saldoFinal: '-40.00' })]);
    expect(febrero.saldoDelMayor).toBe('-40.00');
    // Desde marzo, o todo junto, ya estaba o queda en cero: no hay renglón.
    expect((await auxiliarDe(cuenta.id, '2026-03-01', '2026-03-31')).sinTercero).toBeNull();
    expect((await auxiliarDe(cuenta.id, '2026-01-01', '2026-03-31')).sinTercero).toBeNull();
  });

  it('el hallazgo del cierre corta por fecha: avisa en el mes pendiente y no en el que se salda', async () => {
    expect(await avisoDelMes(1)).toContain('1.7 Clientes de enero');
    expect(await avisoDelMes(2)).not.toContain('1.7 Clientes de enero');
  });
});

describe('asignar y luego quitar el tercero', () => {
  it('el hallazgo cuenta una sola línea, no las tres', async () => {
    const cuenta = await cuentaConConcepto('1.8', 'Clientes de abril');
    const cobro = await exitosa(registrar({ fecha: '2026-04-06' }), 201);

    await asignar(cobro.id, escenario.terceroId);
    await asignar(cobro.id, null);

    expect(await avisoDelMes(4)).toMatch(
      /1\.8 Clientes de abril pide tercero y tiene 1 línea del mes sin él \(Debe \D*0\.00, Haber \D*40\.00\)/,
    );
    const auxiliar = await auxiliarDe(cuenta.id, '2026-04-01', '2026-04-30');
    expect(auxiliar.sinTercero).toMatchObject({ saldoFinal: '-40.00', porAsignar: true });
  });
});
