/**
 * CU-5de, segunda revisión: la última renta de un contrato incluye lo que devengó un cierre vigente, al cerrar y al
 * devengar a mano; y esa renta protege la unidad, la forma y la anulación del contrato.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CONTRATOS } from './soporte/escenario-de-contratos.js';
import {
  armarRentaAlCerrar,
  DISTINTO,
  PORCENTAJE,
  type Codigo,
  type RentaAlCerrar,
} from './soporte/escenario-de-renta-al-cerrar.js';

const entorno = usarEntornoApi();
let r: RentaAlCerrar;
let cultivoId = '';

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'rentaultima');
  cultivoId = await r.cultivoCon('Milpa y tabaco', [
    { codigo: 'MAIZ' },
    { codigo: 'SILO', papel: 'coproducto' },
    { codigo: 'TABACO', papel: 'coproducto' },
  ]);
  await r.fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
});

afterAll(() => r.restablecer());

/** Un contrato sobre dos parcelas: el primer ciclo en una y el segundo en la otra. */
async function dosCiclos(pactado: Codigo | null) {
  const parcelas = [await r.parcela(), await r.parcela()];
  const contrato = await r.contratar(parcelas, { pactado });
  const ciclo = async (numero: 0 | 1, codigo: Codigo) =>
    r.cicloEn(parcelas[numero]!, {
      cultivoId,
      cosechas: [[codigo, '50', numero === 0 ? '2026-06-15' : '2026-09-15']],
    });
  return { ...contrato, parcelas, ciclo };
}

async function cerrado(cicloId: string, ajustes: Record<string, unknown>[] = []): Promise<void> {
  const cierre = await r.cerrar(cicloId, ajustes);
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

const estadoDe = async (cicloId: string) => (await r.proponer(cicloId)).ajustesDeRenta[0]?.articuloDistinto;

describe('la última renta cuenta lo que devengaron los cierres', () => {
  it('sin artículo: cerró con maíz y ahora cosecha tabaco, pide confirmar', async () => {
    const { ciclo, contratoId } = await dosCiclos(null);
    await cerrado((await ciclo(0, 'MAIZ')).cicloId);
    const segundo = await ciclo(1, 'TABACO');

    expect(await estadoDe(segundo.cicloId)).toBe('por_confirmar');
    const aMano = await r.devengar({ contratoId, cicloId: segundo.cicloId }, 'TABACO', { mes: '2026-09-01' });
    expect(aMano.cuerpo.error?.codigo).toBe('articulo_de_renta_por_confirmar');
    await r.fijar(DISTINTO, 'bloquear');
    const bloqueado = await estadoDe(segundo.cicloId);
    await r.fijar(DISTINTO, 'avisar');
    expect(bloqueado).toBe('bloqueado');
  });

  it('el silo ya confirmado pasa sin volver a preguntar, también a mano; el maíz pactado pasa', async () => {
    const otraVez = await dosCiclos('MAIZ');
    const vuelta = await dosCiclos('MAIZ');
    for (const { ciclo, contratoId } of [otraVez, vuelta])
      await cerrado((await ciclo(0, 'SILO')).cicloId, [{ contratoId, confirmarArticuloDistinto: true }]);
    const silo = await otraVez.ciclo(1, 'SILO');
    const maiz = await vuelta.ciclo(1, 'MAIZ');

    expect(await estadoDe(silo.cicloId)).toBeNull();
    expect(await estadoDe(maiz.cicloId)).toBeNull();
    const aMano = await r.devengar({ contratoId: otraVez.contratoId, cicloId: silo.cicloId }, 'SILO', {
      mes: '2026-09-01',
    });
    expect(aMano.estado, JSON.stringify(aMano.cuerpo)).toBe(201);
    await cerrado(silo.cicloId);
  });

  it('un silo bajado a cero, un cierre reabierto o unos devengos revertidos hasta cero no cuentan', async () => {
    const aCero = await dosCiclos('MAIZ');
    const reabierto = await dosCiclos('MAIZ');
    const revertido = await dosCiclos('MAIZ');
    const sinPago = { cantidad: '0', motivo: 'Este año no paga' };
    await cerrado((await aCero.ciclo(0, 'SILO')).cicloId, [{ contratoId: aCero.contratoId, ...sinPago }]);
    const primero = await reabierto.ciclo(0, 'SILO');
    await cerrado(primero.cicloId, [{ contratoId: reabierto.contratoId, confirmarArticuloDistinto: true }]);
    expect((await r.reabrir(primero.cicloId)).estado).toBe(200);
    // Se devengó silo a mano, el ciclo solo cosechó tabaco y el cierre lo revierte entero.
    const sinSilo = await revertido.ciclo(0, 'TABACO');
    const devengo = await r.devengar({ contratoId: revertido.contratoId, cicloId: sinSilo.cicloId }, 'SILO', {
      confirmarArticuloDistinto: true,
    });
    expect(devengo.estado, JSON.stringify(devengo.cuerpo)).toBe(201);
    await cerrado(sinSilo.cicloId);

    for (const contrato of [aCero, reabierto, revertido])
      expect(await estadoDe((await contrato.ciclo(1, 'SILO')).cicloId)).toBe('por_confirmar');
  });
});

describe('el contrato con toda su renta devengada por un cierre', () => {
  const editar = async (contratoId: string, parcelas: string[], cambios: Record<string, unknown>) => {
    const ficha = (await r.propietario.get(`${RUTA_DE_CONTRATOS}/${contratoId}`)).cuerpo;
    const cuerpo = { ...ficha, ...cambios, parcelas: parcelas.map((parcelaId) => ({ parcelaId })) };
    return r.propietario.put(`${RUTA_DE_CONTRATOS}/${contratoId}`, cuerpo);
  };
  const enCantidad = {
    formaDeRenta: 'especie_cantidad',
    periodicidad: 'mensual',
    cantidadPorPeriodo: '10',
    porcentajeDeCosecha: null,
    unidadDeEspecie: 'arroba',
  };

  it('no deja cambiar la unidad o la forma, quitar su parcela ni anularlo', async () => {
    const { ciclo, contratoId, parcelas } = await dosCiclos('MAIZ');
    await cerrado((await ciclo(0, 'MAIZ')).cicloId);

    const unidad = await editar(contratoId, parcelas, enCantidad);
    const forma = await editar(contratoId, parcelas, {
      ...{ formaDeRenta: 'dinero', porcentajeDeCosecha: null, periodicidad: 'mensual', articuloId: null },
      ...{ montoPorPeriodo: '100.00', moneda: 'GTQ', montoIncluyeIva: false },
    });
    const sinParcela = await editar(contratoId, [parcelas[1]!], {});
    const anulado = await r.propietario.post(`${RUTA_DE_CONTRATOS}/${contratoId}/anular`, { motivo: 'Error' });

    expect(unidad.cuerpo.error?.codigo).toBe('unidad_de_renta_por_confirmar');
    for (const respuesta of [forma, sinParcela, anulado])
      expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('contrato_con_renta_devengada');
    const libras = (await r.propietario.get('/api/inventarios/unidades')).cuerpo as { id: string; nombre: string }[];
    const otra = libras.find(({ nombre }) => nombre === 'Quintal')!;
    const distinta = await editar(contratoId, parcelas, { ...enCantidad, unidadDeEspecieId: otra.id });
    expect(distinta.cuerpo.error?.mensaje).toContain('devengada al cerrar un ciclo');
  });

  it('cerrado después de vencido el contrato, deja editar otro dato', async () => {
    const parcelaId = await r.parcela();
    const { contratoId } = await r.contratar([parcelaId], { pactado: 'MAIZ' });
    expect((await editar(contratoId, [parcelaId], { fechaDeFin: '2026-05-31' })).estado).toBe(200);
    const { cicloId } = await r.cicloEn(parcelaId, { cultivoId, cosechas: [['MAIZ', '50']] });
    await cerrado(cicloId);

    const editado = await editar(contratoId, [parcelaId], { observaciones: 'Se paga en la finca' });

    expect(editado.estado, JSON.stringify(editado.cuerpo)).toBe(200);
  });
});
