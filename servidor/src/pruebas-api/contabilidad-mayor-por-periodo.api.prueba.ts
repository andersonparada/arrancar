import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import type { RangoDeFechas } from '../modulos/contabilidad/aplicacion/puertos/puertos-de-reportes.js';
import { ConsultasDeSaldosDrizzle } from '../modulos/contabilidad/infraestructura/persistencia/consultas-de-saldos.drizzle.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { partida, prepararEscenarioDeEstados, type EscenarioDeEstados } from './soporte/escenario-de-estados-api.js';

/** Se cierran meses hasta el 13 de 2026: el reloj va a enero de 2027 para que todos hayan terminado. */
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-20T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;
let operador: Operador;

/** El Mayor impreso lee por período: las partidas del 13 (31 de diciembre) no se mezclan con las de diciembre. */
const porPeriodo = (desdeEsCierre: boolean, hastaEsCierre: boolean): RangoDeFechas => ({
  desde: desdeEsCierre ? '2026-12-31' : '2026-01-01',
  hasta: '2026-12-31',
  porPeriodo: { desdeEsCierre, hastaEsCierre },
});

const ventas = () => escenario.cuentas['4.1']!;
const movimientosDeVentas = (rango: RangoDeFechas) =>
  dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, async () => {
    const [movimiento] = await new ConsultasDeSaldosDrizzle().movimientos({ rango, cuentaIds: [ventas()] });
    return movimiento!;
  });
const lineasDeVentas = (rango: RangoDeFechas) =>
  dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    new ConsultasDeSaldosDrizzle().lineas({ rango, cuentaIds: [ventas()], tope: 100 }),
  );

async function cerrarMeses(desde: number, hasta: number) {
  for (let mes = desde; mes <= hasta; mes++) {
    const cierre = await cerrarMes(escenario.cuenta.propietario, mes, { motivo: 'Cierre de la prueba del Mayor' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }
}

/**
 * Una partida de Ventas contra Capital del 13. Hoy no se puede escribir con fecha 31 de diciembre (es futura), así que
 * se escribe en el mes abierto y, ya cerrados los períodos, el dueño de la base la pasa al 13.
 */
async function partidaDelPeriodo13() {
  await partida(escenario, { tipo: 'diario', fecha: '2026-08-15', debe: '4.1', haber: '3.1', monto: '1000.00' });
  await cerrarMeses(1, 13);
  await consultar(
    `set session_replication_role = replica;
     update contabilidad.partidas set fecha = '2026-12-31', mes = 13, tipo = 'cierre'
      where empresa_id = '${escenario.cuenta.empresaId}' and glosa = 'Partida del 2026-08-15'`,
  );
}

beforeAll(async () => {
  escenario = await prepararEscenarioDeEstados(entorno, 'mayorporperiodo');
  await partidaDelPeriodo13();
  const [usuario] = await consultar<{ id: string }>("select id from core.usuarios where usuario = 'mayorporperiodo'");
  const { cuentaId, empresaId } = escenario.cuenta;
  operador = { usuarioId: usuario!.id, cuentaId, empresaId, esSuperacceso: false };
});

describe('el Mayor por período', () => {
  it('los meses 1 a 12 no incluyen las partidas del 13, aunque lleven la fecha del 31 de diciembre', async () => {
    const solo12 = await movimientosDeVentas(porPeriodo(false, false));
    const porFecha = await movimientosDeVentas({ desde: '2026-01-01', hasta: '2026-12-31' });

    expect(solo12.debeCentavos).toBe(0);
    expect(porFecha.debeCentavos).toBeGreaterThan(0);
    expect((await lineasDeVentas(porPeriodo(false, false))).every((l) => l.tipo !== 'cierre')).toBe(true);
  });

  it('el mes 13 solo trae el cierre y arrastra todo diciembre como saldo anterior', async () => {
    const solo13 = await movimientosDeVentas(porPeriodo(true, true));
    const lineas = await lineasDeVentas(porPeriodo(true, true));

    expect(solo13.haberCentavos).toBe(0);
    expect(solo13.debeCentavos).toBeGreaterThan(0);
    expect(solo13.inicialCentavos).toBeLessThan(0);
    expect(lineas.length).toBeGreaterThan(0);
    expect(lineas.every((l) => l.tipo === 'cierre')).toBe(true);
  });
});
