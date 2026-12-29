/**
 * CT-ORI-u: regenerar el mes de una nota corregida, reclasificada y después asignada a un ciclo deja las cuentas como
 * estaban: el costo se rehace después del cambio de concepto. El costo cae en otro mes porque el de la nota estaba
 * cerrado al asignarlo y se reabrió.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { propietarioDe } from './soporte/escenario-de-asignaciones.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import {
  armarEscenarioDeCostoAsignado,
  asignar,
  iniciarContabilidadDeCostoAsignado,
  notaDe,
  nuevoCicloDeCosto,
  type EscenarioDeCostoAsignado,
} from './soporte/escenario-de-costo-asignado.js';
import { hechoDe, netoDe } from './soporte/lecturas-de-costo-asignado.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCostoAsignado;

const propietario = () => propietarioDe(e.base);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeCostoAsignado(entorno, 'regeneracosto');
  await iniciarContabilidadDeCostoAsignado(e, { empresa: '2025-10-01', contabilidad: '2025-11-01' });
  expect((await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {})).estado).toBe(200);
});

afterAll(() => vi.restoreAllMocks());

async function conceptoEnlazado(cuentaId: string): Promise<string> {
  const creado = await propietario().post('/api/bancos/conceptos', {
    ...{ nombre: 'Fletes de cosecha', aplicaA: 'ambos', actividadDeFlujo: 'operacion', grupoDeFlujo: null },
    ...{ activo: true, esCargoBancario: false, pideDatosDeIntereses: false, admiteFactura: false },
  });
  const enlace = { llave: creado.cuerpo.id, cuentaId };
  expect((await propietario().put('/api/contabilidad/enlaces/concepto_bancario', enlace)).estado).toBe(200);
  return creado.cuerpo.id as string;
}

type Mes = { anio: number; mes: number };

/** Cierra en orden los meses desde el inicio de la contabilidad (noviembre de 2025) hasta el dado. */
async function cerrarHasta({ anio, mes }: Mes): Promise<void> {
  for (let total = 2025 * 12 + 10; total <= anio * 12 + mes - 1; total += 1) {
    const ruta = deMes((total % 12) + 1, Math.floor(total / 12));
    const revision = await propietario().post(`${ruta}/revision`);
    const cierre = await propietario().post(`${ruta}/cerrar`, { huella: revision.cuerpo.huella, motivo: 'Prueba' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }
}

/** La nota baja a Q400.00 y pasa al concepto nuevo; devuelve su id. */
async function corregirYReclasificar(fecha: string, conceptoId: string): Promise<string> {
  const movimientoId = await notaDe(e, fecha);
  const corregida = await propietario().put(`/api/bancos/notas/${movimientoId}`, {
    ...{ tipo: 'debito', fecha, monto: '400.00', referencia: 'Flete', beneficiario: 'Transportista' },
    ...{ observaciones: null, cuentaBancariaId: e.cuentaBancariaId, conceptoId: e.base.conceptoBancarioId },
  });
  expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
  const cambio = { movimientoIds: [movimientoId], conceptoId };
  expect((await propietario().post('/api/bancos/notas/reclasificar', cambio)).cuerpo).toMatchObject({
    reclasificados: 1,
  });
  return movimientoId;
}

/** Asigna la nota a un ciclo con su mes cerrado, así el costo queda en el mes siguiente, y lo reabre. */
async function asignarEnElMesSiguiente(movimientoId: string, delaNota: Mes): Promise<string> {
  const cicloId = await nuevoCicloDeCosto(e);
  await cerrarHasta(delaNota);
  const asignacion = await asignar(e, {
    ...{ origen: 'movimiento_bancario', origenId: movimientoId, cicloId, monto: '400' },
  });
  const reabierto = await propietario().post(`${deMes(delaNota.mes, delaNota.anio)}/reabrir`, { motivo: 'Prueba' });
  expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
  return asignacion;
}

const saldos = () =>
  Promise.all(
    [e.cuentas.conceptoBancario, e.cuentas.gastoDelSegundoConcepto, e.cuentas.enProceso].map(saldoDeLaCuenta),
  );

describe('regenerar el mes de una nota con un costo asignado después del cambio de concepto', () => {
  it('deja las cuentas y el asiento del costo como estaban', async () => {
    const fecha = haceDias(40);
    const conceptoId = await conceptoEnlazado(e.cuentas.gastoDelSegundoConcepto);
    const [anio, mes] = fecha.split('-').map(Number) as [number, number];
    const movimientoId = await corregirYReclasificar(fecha, conceptoId);
    const asignacion = await asignarEnElMesSiguiente(movimientoId, { anio, mes });
    const antes = { cuentas: await saldos(), costo: await netoDe(e, asignacion) };

    const regenerado = await propietario().post(`/api/contabilidad/periodos/${anio}/${mes}/regenerar`, {});

    expect(regenerado.cuerpo, JSON.stringify(regenerado.cuerpo)).toMatchObject({ reproceso: { conError: 0 } });
    expect(antes.cuentas[2]).toBe(40_000);
    expect({ cuentas: await saldos(), costo: await netoDe(e, asignacion) }).toEqual(antes);
    expect(await hechoDe(asignacion)).toMatchObject({ estado: 'contabilizado' });
  });
});
