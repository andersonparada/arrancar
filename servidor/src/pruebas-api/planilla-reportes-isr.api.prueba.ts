/**
 * PL-12, cuadre del contador: el reporte «ISR retenido por mes» cuenta cada recibo en el mes que cuenta
 * `planilla.isr_retenido_del_mes` (la declaración del ISR), con el pago vigente, los recibos `sin_pago` y el devengo.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  MES,
  PERMISOS_DE_DECLARACIONES,
  RUTA_DEL_ISR,
  afiliadoConSueldoMensual,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba de reportes del ISR';
const RUTA = '/api/planilla/reportes/isr-retenido-por-mes';
const CLAVE = 'planilla.isr.mes_de_retencion';
const ANIO = '?desde=2026-01-01&hasta=2026-12-31';

let cuenta: CuentaDePrueba;
let lector: ClienteApi;
let planillaId: string;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reportes del ISR',
    usuario: 'propietarioreportesisr',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Reporte ISR',
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar'],
  });
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lector',
    apellidos: 'Reporte ISR',
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.reportes.ver', 'planilla.declaraciones.ver'],
  });
  planillaId = await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: 4, numeroDeAfiliacion: '555004' }),
    aprobador,
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

const reporte = async (periodo = ANIO) => (await lector.get(`${RUTA}${periodo}`)).cuerpo;
const delMes = async (mes: string) =>
  (await lector.get(`${RUTA_DEL_ISR}/del-mes?mes=${mes}`)).cuerpo.retenido as string;
const retenidoDe = (cuerpo: { filas: Array<{ mes: string; retenido: string }> }, mes: string) =>
  cuerpo.filas.find((fila) => fila.mes === mes)?.retenido ?? '0.00';
const notas = (cuerpo: { notas: string[] }) => cuerpo.notas.join(' ');
const MESES = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}-01`);

/** El reporte de todo 2026 dice lo mismo que la declaración en cada mes. */
async function cuadraConLaDeclaracion(): Promise<void> {
  const cuerpo = await reporte();
  for (const mes of MESES) expect(retenidoDe(cuerpo, mes), mes).toBe(await delMes(mes));
}

describe('ISR retenido por mes con el criterio de pago (por omisión)', () => {
  it('un recibo aprobado sin pagar no cuenta y sale en una nota que no suma', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: CLAVE, valor: null });
    const cuerpo = await reporte();

    expect(cuerpo.filas).toEqual([]);
    expect(cuerpo.totales.retenido).toBe('0.00');
    expect(notas(cuerpo)).toContain('Hay 1 recibo aprobado con ISR (Q400.00) que todavía no se pagan');
    expect(notas(cuerpo)).toContain('se verán en el mes en que se paguen');
    await cuadraConLaDeclaracion();
  });

  it('un recibo pagado en un mes distinto del previsto cae en el mes del pago, y si se anula el pago, sale de ese mes', async () => {
    const [recibo] = await comoPropietario<{ id: string }>(`select id from planilla.recibos where planilla_id = $1`, [
      planillaId,
    ]);
    const { chequeraId } = await cuentaConChequera(cuenta.propietario, 'Cheques del reporte del ISR', '50000.00');
    const pago = await cuenta.propietario.post('/api/planilla/pagos/cheques', {
      cheques: [{ reciboId: recibo!.id, chequeraId }],
    });
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    const [fila] = await comoPropietario<{ mes: string; fecha: string }>(
      `select to_char(date_trunc('month', fecha), 'YYYY-MM-DD') as mes, fecha::text from planilla.pagos where id = $1`,
      [pago.cuerpo[0].id],
    );
    const periodo = `?desde=${fila!.mes}&hasta=${fila!.fecha}`;

    const conPago = await reporte(periodo);
    const marzo = await reporte();
    const anulado = await cuenta.propietario.post(`/api/planilla/pagos/${pago.cuerpo[0].id}/anular`, {
      motivo: 'Se anula para la prueba',
    });
    const sinPago = await reporte(periodo);

    expect(conPago.filas).toHaveLength(1);
    expect(conPago.filas[0]).toMatchObject({ mes: fila!.mes, retenido: '400.00', recibos: 1, diferencia: '400.00' });
    expect(conPago.filas[0].pagado).toBeNull();
    expect(notas(conPago)).not.toContain('todavía no se pagan');
    expect(retenidoDe(marzo, MES)).toBe('0.00');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(sinPago.filas).toEqual([]);
    expect(notas(sinPago)).toContain('Hay 1 recibo aprobado con ISR');
  });
});

describe('recibos de neto cero (sin_pago) con el criterio de pago', () => {
  /** Mueve la planilla y marca sus recibos sin pago, saltando la protección de planillas aprobadas (solo en la prueba). */
  const ubicar = (fechaDePago: string, aprobadaEn: string) =>
    comoPropietario(
      `set session_replication_role = replica;
       update planilla.planillas set fecha_de_pago = '${fechaDePago}', aprobada_en = '${aprobadaEn}' where id = '${planillaId}';
       update planilla.recibos set estado_de_pago = 'sin_pago' where planilla_id = '${planillaId}'`,
      [],
    );

  it('aprobado antes de su fecha de pago cae en el mes de la fecha de pago', async () => {
    await ubicar('2026-04-05', '2026-03-31T18:00:00-06:00');
    const cuerpo = await reporte();

    expect(retenidoDe(cuerpo, '2026-04-01')).toBe('400.00');
    expect(retenidoDe(cuerpo, MES)).toBe('0.00');
    expect(notas(cuerpo)).not.toContain('todavía no se pagan');
    await cuadraConLaDeclaracion();
  });

  it('aprobado después de su fecha de pago cae en el mes de la aprobación, con la hora de Guatemala', async () => {
    await ubicar('2026-04-05', '2026-05-03T15:00:00Z');
    const enMayo = await reporte();
    await ubicar('2026-04-05', '2026-05-01T02:00:00Z');
    const deNocheEnAbril = await reporte();

    expect(retenidoDe(enMayo, '2026-05-01')).toBe('400.00');
    expect(retenidoDe(enMayo, '2026-04-01')).toBe('0.00');
    expect(retenidoDe(deNocheEnAbril, '2026-04-01')).toBe('400.00');
    await cuadraConLaDeclaracion();
  });
});

describe('ISR retenido por mes con el criterio de devengo', () => {
  it('cae en el mes en que termina el período de la planilla, con el pago a la SAT de ese mes', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: CLAVE, valor: 'devengo' });
    const cuerpo = await reporte();

    expect(cuerpo.filas).toHaveLength(1);
    expect(cuerpo.filas[0]).toMatchObject({ mes: MES, retenido: '400.00', diferencia: '400.00' });
    expect(cuerpo.columnas.map((c: { clave: string }) => c.clave)).toEqual(
      expect.arrayContaining(['pagado', 'diferencia']),
    );
    expect(notas(cuerpo)).toContain('termina el período de la planilla');
    await cuadraConLaDeclaracion();
  });
});
