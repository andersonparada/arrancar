/**
 * COSTO-ANULADO por la API: para costear, lo anulado vale cero en todo corte aunque su reversa lleve la fecha de la
 * anulación; y el auxiliar de la bolsa la sigue teniendo en los cortes anteriores a ella, como el Mayor.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { mediador, preguntarACultivos } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let maizId = '';
let contador = 0;

const propietario = () => propietarioDe(e);

async function creado(ruta: string, cuerpo: unknown) {
  const respuesta = await propietario().post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

async function aplicarInsumos(cicloId: string, fecha: string, monto: string): Promise<void> {
  const insumoId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const renglones = [{ articuloId: insumoId, cantidad: '100', costoTotal: monto }];
  expect((await entrada(propietario(), { bodegaId, fecha: '2026-03-01', renglones })).estado).toBe(201);
  const aplicacion = { cicloId, fecha, bodegaId, rubroId: e.rubroId };
  await creado('/api/cultivos/aplicaciones', { ...aplicacion, renglones: [{ articuloId: insumoId, cantidad: '100' }] });
}

/** Una factura de marzo asignada al ciclo o a la bolsa y anulada hoy: su reversa queda con la fecha de hoy. */
async function asignarYAnular(monto: string, destino: Record<string, unknown>): Promise<void> {
  const { lineaId } = await registrarFactura(e, { fechaEmision: '2026-03-10', fechaRecepcion: '2026-03-10' });
  const origen = { origen: 'linea_de_compra', origenId: lineaId, monto, cicloId: null };
  const asignada = await creado(RUTA_DE_ASIGNACIONES, cuerpoDeAsignacion(e, { ...origen, ...destino }));
  const anulada = await propietario().post(`${RUTA_DE_ASIGNACIONES}/${asignada.id}/anular`, { motivo: 'Mal puesta' });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
}

/** El ciclo del ensayo: presupuesto de Q20,000.00 para 1,000 cajas, con un gasto anulado después. */
async function cicloDelEnsayo(): Promise<{ cicloId: string; parcelaId: string }> {
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: `CA-${(contador += 1)}`, uso: 'cultivo_anual' });
  const cambios = { codigo: `ANU-${contador}`, produccionEsperada: '1000', articuloDeProduccionId: maizId };
  const cuerpo = cuerpoDeCiclo(e.siembras, parcelaId, cambios);
  const cicloId = (await creado(RUTA_DE_CICLOS, cuerpo)).id as string;
  const renglon = { rubroId: e.rubroId, concepto: 'Todo', mes: '2026-05-01', monto: '20000.00' };
  await creado(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`, renglon);
  await aplicarInsumos(cicloId, '2026-05-10', '8000.00');
  await asignarYAnular('557.79', { cicloId });
  await aplicarInsumos(cicloId, '2026-09-20', '2045.36');
  return { cicloId, parcelaId };
}

const cosechar = (cicloId: string, fecha: string) =>
  creado('/api/cultivos/cosechas', {
    cicloId,
    fecha,
    bodegaId,
    renglones: [{ articuloId: maizId, cantidad: '100', metodoDeMedicion: 'bascula' }],
  });

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'costoanulado');
  referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  const maiz = { tipoDeInventario: 'producto_terminado', manejaLotes: true };
  maizId = await crearArticuloDe(e.siembras.cuenta, referencias, maiz);
  const productos = [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }];
  const puestos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, { productos });
  expect(puestos.estado, JSON.stringify(puestos.cuerpo)).toBe(200);
});

describe('costear con una fecha anterior a la anulación', () => {
  it('la cosecha no cuenta el gasto anulado, con gastos posteriores a su fecha', async () => {
    const { cicloId } = await cicloDelEnsayo();

    expect((await cosechar(cicloId, '2026-09-15')).costoTotal).toBe('2000.00');
  });

  it('la cosecha no cuenta el gasto anulado cuando ya entraron todos los gastos', async () => {
    const { cicloId } = await cicloDelEnsayo();

    expect((await cosechar(cicloId, '2026-09-25')).costoTotal).toBe('2000.00');
  });

  it('la pérdida toma su porcentaje de lo que de verdad hay en proceso', async () => {
    const { cicloId, parcelaId } = await cicloDelEnsayo();

    const perdida = await creado('/api/cultivos/perdidas', {
      ...{ cicloId, fecha: '2026-09-15', causa: 'granizo', porcentaje: '50', soporte: 'acta_notarial' },
      parcelas: [{ parcelaId, superficieM2: '1000' }],
    });

    expect(perdida.monto).toBe('4000.00');
  });
});

describe('el auxiliar de la bolsa al corte', () => {
  const bolsaAl = async (fecha: string): Promise<number> => {
    const respuesta = await preguntarACultivos(e.siembras, (operador) =>
      mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito: 'apertura' }),
    );
    return respuesta!.lineas
      .filter((l) => l.rol === 'costos_agricolas_por_distribuir')
      .reduce((suma, l) => suma + l.montoCentavos, 0);
  };

  it('tiene lo anulado hasta la fecha de su anulación, como el Mayor, y la bolsa nunca lo reparte', async () => {
    await asignarYAnular('500', { localidadId: e.siembras.localidadId });

    expect(await bolsaAl('2026-03-31')).toBe(50_000);
    expect(await bolsaAl('2099-12-31')).toBe(0);
    const ruta = `/api/cultivos/repartos/propuesta?localidadId=${e.siembras.localidadId}&mes=2026-03-01`;
    expect((await propietario().get(ruta)).cuerpo.saldoDeLaBolsa).toBe('0.00');
  });
});
