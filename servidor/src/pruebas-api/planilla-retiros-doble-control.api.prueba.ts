import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_RETIROS, planillaAprobada, fijarTopeDeRetiros } from './planilla-pagos.soporte.js';

/**
 * PL-9, segunda revisión: al repartir, Bancos no suma el cheque del retiro (ya registrado) a su propio acumulado, así que
 * «quien aprobó no paga» solo salta cuando el retiro mismo llega al umbral.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobadorQuePaga: ClienteApi;
let custodioId: string;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Retiros doble control',
    usuario: 'propietarioretdc',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  escenario = await prepararPlanilla(cuenta);
  aprobadorQuePaga = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Que paga',
    permisos: [
      ...PERMISOS_DE_PAGOS,
      'planilla.montos.ver',
      'planilla.planillas.aprobar',
      'planilla.pagos.ver',
      'planilla.pagos.pagar',
    ],
  });
  custodioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
});

afterAll(async () => {
  await fijarAprobaciones(entorno, cuenta.empresaId, { ...SIN_APROBACIONES, niveles: null });
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

/** Un retiro de Q 3,000.00 y el reparto de un recibo de una planilla que aprobó quien reparte. */
async function repartirConUmbral(desde: string) {
  await fijarAprobaciones(entorno, cuenta.empresaId, {
    ...SIN_APROBACIONES,
    cheques: true,
    niveles: [{ desde, aprobadores: 1 }],
  });
  const { reciboId } = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador: aprobadorQuePaga });
  const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Umbral ${desde} ${Math.random()}`, '50000.00');
  const retiro = await cuenta.propietario.post(RUTA_DE_RETIROS, {
    forma: 'cheque',
    chequeraId,
    monto: '3000.00',
    custodioUsuarioId: custodioId,
  });
  expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);
  return aprobadorQuePaga.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/repartir`, { reciboIds: [reciboId] });
}

describe('el acumulado de Bancos al repartir un retiro', () => {
  it('no cuenta dos veces el cheque del retiro: Q 3,000 no llega a un umbral de Q 5,000', async () => {
    const reparte = await repartirConUmbral('5000.00');

    expect(reparte.estado, JSON.stringify(reparte.cuerpo)).toBe(201);
  });

  it('sí rechaza a quien aprobó cuando el retiro mismo llega al umbral', async () => {
    const reparte = await repartirConUmbral(NIVELES_DE_PRUEBA[1]!.desde);

    expect(reparte.estado).toBe(422);
    expect(reparte.cuerpo.error.codigo).toBe('quien_aprobo_no_paga');
  });
});
