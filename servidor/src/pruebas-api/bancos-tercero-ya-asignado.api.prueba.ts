/**
 * CT-TER-B: lo sin tercero que ya se saldó al asignarlo deja de avisarse en el auxiliar y en la revisión del cierre.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { enlazarRol, prepararEscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';
import type { EscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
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

describe('lo que ya se asignó deja de avisarse', () => {
  const marzo = async (cuentaId: string) => {
    const auxiliar = await exitosa(
      propietario().get(
        `/api/contabilidad/reportes/auxiliar-por-tercero?desde=2026-03-01&hasta=2026-03-31&cuentaId=${cuentaId}`,
      ),
    );
    const revision = await exitosa(propietario().get('/api/contabilidad/periodos/2026/3/revision'));
    const aviso = revision.hallazgos.find((h: any) => h.codigo === 'lineas_sin_tercero');
    return { sinTercero: auxiliar.sinTercero, aviso: aviso?.mensaje ?? '' };
  };

  it('no quedan ni renglón ni hallazgo; dos documentos opuestos sin tercero sí salen', async () => {
    const cuenta = await crearCuenta('1.6', 'Clientes de marzo', true);
    const concepto = await exitosa(
      propietario().post('/api/bancos/conceptos', {
        ...{ nombre: 'Cobro de marzo', aplicaA: 'ambos', actividadDeFlujo: 'operacion', grupoDeFlujo: null },
        ...{ esCargoBancario: false, pideDatosDeIntereses: false, admiteFactura: false, activo: true },
      }),
      201,
    );
    await enlazarRol(escenario, { rol: 'concepto_bancario', llave: concepto.id, cuentaId: cuenta.id });
    conceptoId = concepto.id;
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
