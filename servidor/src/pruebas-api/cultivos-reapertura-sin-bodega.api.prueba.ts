/**
 * CU-CT-c (revisión, hallazgo H-5 y casos 5 y 14 de §17): quien ve la localidad pero no la bodega de donde salieron los
 * insumos reabre completo, por los dos caminos que reabren un ciclo cerrado desde Cultivos. El recálculo que llegó con el
 * ciclo cerrado vuelve a él y la variación queda en cero.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { crearArticuloDe } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, RUTA_DE_PLANTACIONES, crearParcelaSembrable } from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { armarProduccionContable } from './soporte/escenario-de-produccion-contable.js';
import { crearOperadorDeFinca } from './soporte/operador-sin-bodega.js';

const entorno = usarEntornoApi();
let p: Awaited<ReturnType<typeof armarProduccionContable>>;
let central = '';
let variacion = '';
let conCostos: ClienteApi;
let sinCostos: ClienteApi;
let contador = 0;
const anunciados: Array<{ nombre: string; [dato: string]: unknown }> = [];

const PERMISOS = ['cultivos.ciclos.ver', 'cultivos.ciclos.reabrir', 'cultivos.plantaciones.ver'];
const DE_PLANTACIONES = 'cultivos.plantaciones.iniciar-produccion';

beforeAll(async () => {
  for (const nombre of [
    'cultivos.insumos_recalculados',
    'cultivos.inicio_de_produccion_anulado',
    'cultivos.ciclo_reabierto',
  ] as const)
    busEventos.suscribir(nombre, (datos) => {
      anunciados.push({ nombre, ...datos });
    });
  p = await armarProduccionContable(entorno, 'reaperturasinbodega');
  central = await crearBodega(p.propietario);
  await p.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '5', nombre: 'Gastos', esDeDetalle: false, naturaleza: 'deudora', tipo: 'resultados' },
  });
  variacion = await crearCuentaDeDetalle(p.propietario, { codigo: '5.1', nombre: 'Variación', resultados: true });
  await p.enlazar('variacion_de_produccion_agricola', variacion);
  const acceso = { cuenta: p.e.cuenta, localidadId: p.e.localidadId, bodegaIds: [p.bodegaId] };
  conCostos = await crearOperadorDeFinca(entorno, acceso, {
    ...{ nombres: 'Encargado', apellidos: 'Confinca' },
    permisos: [...PERMISOS, DE_PLANTACIONES, 'cultivos.costos.ver'],
  });
  sinCostos = await crearOperadorDeFinca(entorno, acceso, {
    ...{ nombres: 'Capataz', apellidos: 'Sinmontos' },
    permisos: [...PERMISOS, DE_PLANTACIONES],
  });
});

/** Un insumo nuevo, comprado a Q2.00 en la bodega central, y 10 unidades aplicadas al ciclo (Q20.00). */
async function aplicarDeCentral(cicloId: string): Promise<string> {
  const articuloId = await crearArticuloDe(p.e.cuenta, p.referencias, { tipoDeInventario: 'materia_prima' });
  await comprar(articuloId, '2026-03-01', '200.00');
  const aplicada = await p.propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId: central, rubroId: p.rubroId },
    renglones: [{ articuloId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return articuloId;
}

/** Con fecha anterior a la salida, la compra cambia lo que costó lo aplicado. */
async function comprar(articuloId: string, fecha: string, costoTotal: string) {
  const compra = await entrada(p.propietario, {
    ...{ bodegaId: central, fecha },
    renglones: [{ articuloId, cantidad: '100', costoTotal }],
  });
  expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
}

const centavos = async (cicloId: string) =>
  Math.round(Number((await p.propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.costoReal) * 100);

const auditoria = async (registroId: string) => {
  const [fila] = await comoPropietario<{ devuelta: { recalculos: unknown[] } }>(
    `select anterior->'variacionDevuelta' as devuelta from core.auditoria
      where registro_id = $1 and accion = 'reabrir' order by creado_en desc limit 1`,
    [registroId],
  );
  return fila!.devuelta;
};

/** Una formación con Q20.00 de la bodega central, ya en producción, y Q10.00 que llegaron con su ciclo cerrado. */
async function formacionConRecalculoPendiente(): Promise<{ plantacionId: string; cicloId: string }> {
  contador += 1;
  const parcelaId = await crearParcelaSembrable(p.e, { codigo: `SB-P${contador}`, uso: 'cultivo_permanente' });
  const creada = await p.propietario.post(RUTA_DE_PLANTACIONES, {
    ...{ codigo: `SB-PL${contador}`, localidadId: p.e.localidadId, cultivoId: p.e.permanenteId },
    ...{ fechaDeSiembra: '2026-03-01', plantas: 100 },
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const plantacionId = creada.cuerpo.id as string;
  const cicloId = creada.cuerpo.cicloDeFormacionId as string;
  const articuloId = await aplicarDeCentral(cicloId);
  const inicio = await p.propietario.post(`${RUTA_DE_PLANTACIONES}/${plantacionId}/iniciar-produccion`, {
    fecha: '2026-09-10',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  await comprar(articuloId, '2026-04-01', '400.00');
  return { plantacionId, cicloId };
}

const anularInicio = (operador: ClienteApi, plantacionId: string) =>
  operador.post(`${RUTA_DE_PLANTACIONES}/${plantacionId}/anular-inicio`, { motivo: 'Se adelantó' });

describe('reabrir un ciclo sin ver la bodega de sus insumos', () => {
  it('reabrir el ciclo devuelve el recálculo completo', async () => {
    const cicloId = await p.nuevoCiclo();
    const articuloId = await aplicarDeCentral(cicloId);
    const cosecha = await p.propietario.post('/api/cultivos/cosechas', {
      ...{ cicloId, fecha: '2026-09-15', bodegaId: p.bodegaId },
      renglones: [{ articuloId: p.maizId, cantidad: '100', metodoDeMedicion: 'bascula' }],
    });
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    const cierre = await p.propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const antes = await saldoDeLaCuenta(variacion);
    await comprar(articuloId, '2026-04-01', '400.00');
    expect(await saldoDeLaCuenta(variacion)).toBe(antes + 1_000);

    const reabierto = await conCostos.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltó un costo' });

    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await centavos(cicloId)).toBe(3_000);
    expect(await saldoDeLaCuenta(variacion)).toBe(antes);
    expect((await auditoria(cicloId)).recalculos).toMatchObject([{ montoCentavos: 1_000, cicloId }]);
  });

  it('anular el inicio de producción devuelve el recálculo, lo anuncia antes y avisa con el monto', async () => {
    const antes = await saldoDeLaCuenta(variacion);
    const { plantacionId, cicloId } = await formacionConRecalculoPendiente();
    anunciados.length = 0;

    const respuesta = await anularInicio(conCostos, plantacionId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await centavos(cicloId)).toBe(3_000);
    expect(await saldoDeLaCuenta(variacion)).toBe(antes);
    expect(anunciados.map((evento) => evento.nombre)).toEqual([
      'cultivos.insumos_recalculados',
      'cultivos.inicio_de_produccion_anulado',
    ]);
    expect((await auditoria(plantacionId)).recalculos).toMatchObject([{ montoCentavos: 1_000, cicloId }]);
    expect(respuesta.cuerpo.avisos).toContainEqual({
      codigo: 'variacion_devuelta_al_ciclo',
      mensaje: expect.stringContaining('Q 10.00') as string,
    });
  });

  it('sin `cultivos.costos.ver`, el aviso no dice montos', async () => {
    const { plantacionId, cicloId } = await formacionConRecalculoPendiente();

    const respuesta = await anularInicio(sinCostos, plantacionId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await centavos(cicloId)).toBe(3_000);
    const [aviso] = (respuesta.cuerpo.avisos as Array<{ codigo: string; mensaje: string }>).filter(
      (a) => a.codigo === 'variacion_devuelta_al_ciclo',
    );
    expect(aviso!.mensaje).not.toMatch(/Q\s?\d/);
  });
});
