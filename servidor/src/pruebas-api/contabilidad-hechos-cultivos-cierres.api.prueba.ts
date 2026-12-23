/**
 * CU-CT-c §9.2 y §9.3, casos 8, 10 y 13 de §17 con la base real: el cierre hasta las cuentas cuando la cosecha se usó
 * en el mismo ciclo, como semilla en otro o la consumió otro módulo, y el cuadre en cada fecha de corte.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { armarRecalculosContables } from './soporte/escenario-de-recalculos-contables.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarRecalculosContables>>;

beforeAll(async () => {
  e = await armarRecalculosContables(entorno, 'cierrescultivos');
});

const AJUSTE = '/api/configuracion/contabilidad.inventarios.ajuste_de_lo_producido';

/** Aplica 40 libras (Q80.00) y cosecha 100 unidades, que se llevan todo lo acumulado. */
async function cicloCosechado(): Promise<{ cicloId: string; productoId: string }> {
  const { cicloId } = await e.nuevoCiclo();
  const insumo = await e.insumo();
  await e.aplicar(cicloId, insumo.articuloId);
  const productoId = await e.producto();
  await e.cosechar(cicloId, productoId);
  return { cicloId, productoId };
}

/** Q80.00 más al ciclo después de cosechar: es la diferencia que el cierre reparte. */
async function masCosto(cicloId: string): Promise<void> {
  const insumo = await e.insumo();
  await e.aplicar(cicloId, insumo.articuloId, { fecha: e.haceDias(5) });
}

describe('el ciclo que usa su propia cosecha (caso 8)', () => {
  it('cierra con su auxiliar en 0 y todo cuadra en cada fecha', async () => {
    const { cicloId, productoId } = await cicloCosechado();
    await e.aplicar(cicloId, productoId, { cantidad: '10', fecha: e.haceDias(5) });
    await masCosto(cicloId);

    await e.cerrarSinCosechar(cicloId, e.haceDias(4));

    expect(await e.auxiliar(cicloId)).toBe(0);
    expect(await e.h.hechosConError()).toEqual([]);
    await e.exigirCuadres();
  });
});

describe('la cosecha de un ciclo sembrada en otro (caso 8, §9.2)', () => {
  it('el cierre del primero sube el costo del segundo y la variación queda en 0', async () => {
    const primero = await cicloCosechado();
    const segundo = await e.nuevoCiclo();
    await e.aplicar(segundo.cicloId, primero.productoId, { fecha: e.haceDias(5) });
    await masCosto(primero.cicloId);
    const variacion = (await e.saldos())[2];

    await e.cerrarSinCosechar(primero.cicloId, e.haceDias(4));

    // La semilla valía Q32.00 (40 de 100 a Q0.80) y con el cierre vale Q64.00.
    expect([await e.auxiliar(primero.cicloId), await e.auxiliar(segundo.cicloId)]).toEqual([0, 6_400]);
    expect((await e.saldos())[2]).toBe(variacion);
    expect(await e.h.hechosConError()).toEqual([]);
    await e.exigirCuadres();
  });
});

/** Otro módulo saca de la bodega lo cosechado, con su concepto de gasto. */
async function consumir(productoId: string, cantidad: string): Promise<void> {
  const operador = await operadorDeLaCuenta(e.h.e.cuenta);
  await mediador.enviar(operador, 'inventarios.registrar_salida_para_otro_modulo', {
    origen: { modulo: 'ganaderia', documentoId: randomUUID() },
    bodegaId: e.bodegaId,
    fecha: e.haceDias(5),
    conceptoDeGastoId: e.h.e.referencias.conceptoDeGastoId,
    renglones: [{ articuloId: productoId, cantidad, loteId: await e.loteDe(productoId) }],
  });
}

describe.each([
  { opcion: 'variacion', alCerrar: [4_800, 0, 0], despues: [1_600, 1_600, 0] },
  { opcion: 'cuenta_del_destino', alCerrar: [0, 4_800, 0], despues: [0, 3_200, 0] },
])('lo que otro módulo consumió, con $opcion (casos 10 y 13)', ({ opcion, alCerrar, despues }) => {
  /** Variación, gasto y costo de ventas. */
  async function cambios(trabajo: () => Promise<unknown>): Promise<number[]> {
    const cuentas = [e.cuentas.variacion, e.h.cuentas.gasto, e.h.cuentas.costo];
    const leer = () => Promise.all(cuentas.map(saldoDeLaCuenta));
    const antes = await leer();
    await trabajo();
    return (await leer()).map((saldo, indice) => saldo - antes[indice]!);
  }

  it('el ajuste va a esa cuenta al cerrar y al recalcularse el reparto; nunca a costo de ventas', async () => {
    await e.propietario.put('/api/sesion/empresa-activa', { empresaId: e.h.e.cuenta.empresaId });
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.h.e.cuenta.empresaId });
    const valor = { nivel: 'empresa', valor: opcion, motivo: 'Lo pide el contador' };
    expect((await entorno.soporte.put(AJUSTE, valor)).estado).toBe(204);
    const { cicloId, productoId } = await cicloCosechado();
    await consumir(productoId, '60');
    await masCosto(cicloId);
    // La salida misma ya llevó 60 × Q0.80 a su gasto; el cierre reparte Q80.00: Q48.00 a lo consumido.
    expect(await cambios(() => e.cerrarSinCosechar(cicloId, e.haceDias(4)))).toEqual(alCerrar);

    // Otra salida anterior al cierre: Inventarios rehace el reparto del ajuste y manda Q16.00 más a lo consumido.
    expect(await cambios(() => consumir(productoId, '20'))).toEqual(despues);

    expect(await e.auxiliar(cicloId)).toBe(0);
    expect(await e.h.hechosConError()).toEqual([]);
    await e.exigirCuadres();
  });
});

/** Cierra en Contabilidad los meses de 2026 hasta `mes`; devuelve el primer día que queda abierto. */
async function cerrarHasta(mes: number): Promise<string> {
  for (let cada = 1; cada <= mes; cada += 1) {
    const cierre = await cerrarMes(e.propietario, cada, { motivo: 'Cierre de la prueba' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }
  return `2026-${String(mes + 1).padStart(2, '0')}-01`;
}

/** El saldo de la cuenta a esa fecha, en centavos. */
async function saldoAl(cuentaId: string, fecha: string): Promise<number> {
  const [fila] = await comoPropietario<{ centavos: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::bigint::text as centavos
       from contabilidad.lineas_de_partida l join contabilidad.partidas p on p.id = l.partida_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2::date`,
    [cuentaId, fecha],
  );
  return Number(fila!.centavos);
}

describe('un recálculo con el mes ya cerrado en Contabilidad (caso 13)', () => {
  it('se asienta en el primer día abierto y desde ese día todo vuelve a cuadrar', async () => {
    const { cicloId } = await e.nuevoCiclo();
    const insumo = await e.insumo(70);
    await e.aplicar(cicloId, insumo.articuloId, { fecha: e.haceDias(65) });
    const corte = e.haceDias(60);
    const primerDiaAbierto = await cerrarHasta(Number(corte.slice(5, 7)));
    const cerrado = await saldoAl(e.cuentas.enProceso, corte);

    await e.flete([insumo.entradaId], { dias: 62 });

    expect(await saldoAl(e.cuentas.enProceso, corte)).toBe(cerrado);
    expect(await e.h.hechosConError()).toEqual([]);
    await e.exigirCuadres(primerDiaAbierto);
  });
});
