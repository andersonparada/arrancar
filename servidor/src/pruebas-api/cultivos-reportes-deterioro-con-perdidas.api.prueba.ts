/**
 * CU-10 (quinta revisión): el «Deterioro posible» no cuenta dos veces lo registrado como pérdida (NIIF Pymes 13.13 (a)) y
 * avisa que se revise la producción esperada. Cada caso, en la hoja de costo y en cultivos en proceso.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { RUTA_DE_REPORTES, type ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';

const AVISAR = 'cultivos.reportes.avisar_produccion_tras_perdida';
const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let insumoId = '';
let maizId = '';
let rubroId = '';

interface Ciclo {
  codigo: string;
  cicloId: string;
  parcelaId: string;
}

/** Un ciclo con `costo` quetzales de insumos (Q1 la unidad) el 10 de mayo; el maíz vale Q2.50 la unidad. */
async function cicloCon(
  codigo: string,
  { costo, produccion, presupuesto }: { costo: string; produccion: string; presupuesto?: string },
): Promise<Ciclo> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: `P-${codigo}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e, parcelaId, { codigo, produccionEsperada: produccion }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  if (presupuesto !== undefined) {
    const renglon = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`, {
      ...{ rubroId, concepto: 'Todo', mes: '2026-05-01', cantidad: '1', unidad: 'ciclo' },
      costoUnitario: presupuesto,
    });
    expect(renglon.estado, JSON.stringify(renglon.cuerpo)).toBe(201);
  }
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId },
    renglones: [{ articuloId: insumoId, cantidad: costo }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return { codigo, cicloId, parcelaId };
}

async function perder(ciclo: Ciclo, cuanto: { monto?: string; porcentaje?: string; fecha?: string }): Promise<string> {
  const ficha = (await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}`)).cuerpo;
  const creada = await propietario.post('/api/cultivos/perdidas', {
    ...{ cicloId: ciclo.cicloId, fecha: '2026-09-15', causa: 'granizo', soporte: 'acta_notarial' },
    ...{ referenciaDelSoporte: 'A-1', ...cuanto },
    parcelas: [{ parcelaId: ciclo.parcelaId, superficieM2: ficha.parcelas[0].areaSembradaM2 }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/** El deterioro del ciclo y las notas de los dos reportes, a la fecha `hasta`. */
async function leer({ codigo }: Ciclo, hasta = '2026-12-31') {
  const pedir = async (clave: string): Promise<ReporteLeido> => {
    const respuesta = await propietario.get(`${RUTA_DE_REPORTES}/${clave}?desde=2026-01-01&hasta=${hasta}`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    return respuesta.cuerpo as ReporteLeido;
  };
  const [hoja, proceso] = await Promise.all([pedir('hoja-de-costo'), pedir('cultivos-en-proceso')]);
  const produccion = hoja.secciones.find((s) => s.clave === 'produccion')!;
  const de = (filas: ReporteLeido['filas']) => filas.find((f) => f.ciclo === codigo)?.deterioroPosible;
  return {
    montos: [de(produccion.filas), de(proceso.filas)],
    notas: [produccion.notas.join(' '), proceso.notas.join(' ')],
  };
}

const avisoDe = (notas: string, codigo: string): boolean =>
  new RegExp(`Hay pérdidas registradas \\([^)]*\\b${codigo}\\b`).test(notas);

async function fijarAviso(valor: boolean): Promise<void> {
  const respuesta = await entorno.soporte.put(`/api/configuracion/${AVISAR}`, { nivel: 'empresa', valor });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'deterioroconperdidas');
  propietario = e.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  insumoId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  maizId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '500000', costoTotal: '500000.00' }],
  });
  rubroId = (await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true })).cuerpo.id;
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.50' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

describe('pérdidas registradas y deterioro posible', () => {
  it('tabaco con granizo: resta la pérdida, no si es posterior a «hasta» ni si está anulada', async () => {
    const tabaco = await cicloCon('PD-TAB', { costo: '100000', produccion: '36000', presupuesto: '160000' });
    const perdidaId = await perder(tabaco, { monto: '40000.00' });

    const conPerdida = await leer(tabaco);
    expect(conPerdida.montos).toEqual(['30000.00', '30000.00']);
    for (const notas of conPerdida.notas) {
      expect(avisoDe(notas, 'PD-TAB')).toBe(true);
      expect(notas).toContain('No incluye lo registrado como pérdida: ya se reconoció como gasto');
    }

    const antes = await leer(tabaco, '2026-09-01');
    expect(antes.montos).toEqual(['70000.00', '70000.00']);
    expect(antes.notas.some((notas) => avisoDe(notas, 'PD-TAB'))).toBe(false);

    const anulada = await propietario.post(`/api/cultivos/perdidas/${perdidaId}/anular`, { motivo: 'Error' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const sinPerdida = await leer(tabaco);
    expect(sinPerdida.montos).toEqual(['70000.00', '70000.00']);
    expect(sinPerdida.notas.some((notas) => avisoDe(notas, 'PD-TAB'))).toBe(false);
  });

  it('pérdida por porcentaje y sin presupuesto: usa el monto guardado, y apagar el aviso no cambia la cifra', async () => {
    const ciclo = await cicloCon('PD-POR', { costo: '1000', produccion: '100' });
    await perder(ciclo, { porcentaje: '40' });

    const conAviso = await leer(ciclo);
    // 1,000 − 400 contra 100 × 2.50.
    expect(conAviso.montos).toEqual(['350.00', '350.00']);
    expect(conAviso.notas[0]).toMatch(/Sin presupuesto: solo lo gastado \([^)]*PD-POR/);

    await fijarAviso(false);
    const apagado = await leer(ciclo);
    expect(apagado.montos).toEqual(['350.00', '350.00']);
    expect(apagado.notas.some((notas) => notas.includes('Hay pérdidas registradas'))).toBe(false);
    await fijarAviso(true);
  });

  it('pérdida total sin bajar la producción esperada: cero y con el aviso', async () => {
    const ciclo = await cicloCon('PD-TOT', { costo: '1000', produccion: '100' });
    await perder(ciclo, { monto: '1000.00' });

    const leido = await leer(ciclo);

    // Sin saldo en proceso, «Cultivos en proceso» ya no lo lista.
    expect(leido.montos).toEqual(['0.00', undefined]);
    expect(avisoDe(leido.notas[0]!, 'PD-TOT')).toBe(true);
  });

  it('cuadra con el cierre: deterioro más valor neto es el costo real menos las pérdidas', async () => {
    const ciclo = await cicloCon('PD-CIE', { costo: '1000', produccion: '100' });
    await perder(ciclo, { monto: '300.00' });
    const { montos } = await leer(ciclo);
    const cosecha = await propietario.post('/api/cultivos/cosechas', {
      ...{ cicloId: ciclo.cicloId, fecha: '2026-09-20', bodegaId, parcelaId: ciclo.parcelaId },
      renglones: [{ articuloId: maizId, cantidad: '10', metodoDeMedicion: 'bascula' }],
    });
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);

    const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cerrar`, { fecha: '2026-09-30' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    const { costoReal, perdidas } = cierre.cuerpo.cierre as { costoReal: string; perdidas: string };
    // Valor neto: 100 × 2.50 (sin costos de venta).
    expect(Number(montos[0]) + 250).toBeCloseTo(Number(costoReal) - Number(perdidas), 2);
    const hoja = await propietario.get(`${RUTA_DE_REPORTES}/hoja-de-costo?desde=2026-01-01&hasta=2026-12-31`);
    const seccion = (hoja.cuerpo as ReporteLeido).secciones.find((s) => s.clave === 'produccion')!;
    expect(avisoDe(seccion.notas.join(' '), 'PD-CIE')).toBe(false);
  });
});
