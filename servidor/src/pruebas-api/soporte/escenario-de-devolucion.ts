/**
 * Ayudantes de la devolución de la variación al reabrir (CU-CT-b, ajuste (b)): ciclos con una aplicación de insumos, sus
 * divisiones, el cierre y la reapertura por la API, y el recálculo por una compra con fecha anterior.
 */
import { expect } from 'vitest';
import { crearArticuloDe, crearReferencias } from '../cultivos.soporte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './contabilidad-de-modulos.js';
import type { EntornoApi } from './entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
} from './escenario-de-ciclos.js';
import { crearBodega, entrada } from './escenario-de-kardex.js';

export const RUTA_DE_APLICACIONES = '/api/cultivos/aplicaciones';

/** La fecha de hoy en Guatemala: la de los recálculos, y con la que se cierra para poder volver a cerrar. */
export const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });

export interface CicloAplicado {
  cicloId: string;
  parcelaId: string;
  articuloId: string;
  aplicacionId: string;
}

export async function armarDevoluciones(entorno: EntornoApi, sufijo: string) {
  const escenario = await armarEscenarioDeSiembras(entorno, sufijo, ['contabilidad']);
  const propietario = escenario.cuenta.propietario;
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const cuentas = await prepararContabilidad();
  const maizId = await crearArticulo({ tipoDeInventario: 'producto_terminado', manejaLotes: true });
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.50' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  let contador = 0;

  async function prepararContabilidad() {
    await fijarElInicioDeLaEmpresa(escenario.cuenta, '2026-01-01');
    const inicio = await propietario.put('/api/contabilidad/inicio', {
      ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
    });
    expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
    await propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '1', nombre: 'Activo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
    });
    await propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '5', nombre: 'Gastos', esDeDetalle: false, naturaleza: 'deudora', tipo: 'resultados' },
    });
    const enProceso = await crearCuentaDeDetalle(propietario, { codigo: '1.1', nombre: 'En proceso' });
    const variacion = await crearCuentaDeDetalle(propietario, {
      ...{ codigo: '5.1', nombre: 'Variación', resultados: true },
    });
    const materia = await propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '1.3', nombre: 'Materia prima', esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
      ...{ rubro: 'inventarios', claseDeFlujo: 'operacion' },
    });
    expect(materia.estado, JSON.stringify(materia.cuerpo)).toBe(201);
    for (const [rol, cuentaId, llave] of [
      ['cultivos_en_proceso', enProceso, null],
      ['variacion_de_produccion_agricola', variacion, null],
      ['inventario', materia.cuerpo.id as string, 'materia_prima'],
    ]) {
      const enlace = await propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
      expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
    }
    return { enProceso, variacion };
  }

  async function crearArticulo(cambios: Parameters<typeof crearArticuloDe>[2]): Promise<string> {
    return crearArticuloDe(escenario.cuenta, referencias, cambios);
  }

  async function crearRubro(nombre: string): Promise<string> {
    const creado = await propietario.post('/api/cultivos/rubros', { nombre, orden: 1, activo: true });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    return creado.cuerpo.id as string;
  }
  const rubroId = await crearRubro('Fitosanitario');

  /** Aplica 10 unidades de un insumo nuevo, comprado a Q2.00 (Q20.00). */
  async function aplicar(cicloId: string, rubro = rubroId, fecha = '2026-05-10') {
    const articuloId = await crearArticulo({ tipoDeInventario: 'materia_prima' });
    await comprar(articuloId, { fecha: '2026-03-01', costoTotal: '200.00' });
    const aplicada = await propietario.post(RUTA_DE_APLICACIONES, {
      ...{ cicloId, fecha, bodegaId, rubroId: rubro },
      renglones: [{ articuloId, cantidad: '10' }],
    });
    expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
    return { articuloId, aplicacionId: aplicada.cuerpo.id as string };
  }

  /** Una compra de 100 unidades: con fecha anterior a la salida, Inventarios recostea la aplicación. */
  async function comprar(articuloId: string, datos: { fecha: string; costoTotal: string }) {
    const compra = await entrada(propietario, {
      ...{ bodegaId, fecha: datos.fecha },
      renglones: [{ articuloId, cantidad: '100', costoTotal: datos.costoTotal }],
    });
    expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
  }

  /** Un ciclo de 4,000 m² con una aplicación de Q20.00. */
  async function cicloAplicado(): Promise<CicloAplicado> {
    contador += 1;
    const parcelaId = await crearParcelaSembrable(escenario, { codigo: `VD-${contador}`, uso: 'cultivo_anual' });
    const ciclo = await propietario.post(
      RUTA_DE_CICLOS,
      cuerpoDeCiclo(escenario, parcelaId, {
        ...{ codigo: `VD-C${contador}`, fechaDeSiembraPlaneada: '2026-02-01', produccionEsperada: '36000' },
        parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
      }),
    );
    expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
    const cicloId = ciclo.cuerpo.id as string;
    return { cicloId, parcelaId, ...(await aplicar(cicloId)) };
  }

  async function dividir(cicloId: string, datos: { fecha: string; parcelaId: string; cantidad: string }) {
    contador += 1;
    const { fecha, parcelaId, cantidad } = datos;
    const division = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, {
      ...{ fecha, codigo: `VD-N${contador}`, nombre: 'Milpa para silo' },
      parcelas: [{ parcelaId, cantidad, unidad: 'm2' }],
    });
    expect(division.estado, JSON.stringify(division.cuerpo)).toBe(201);
    return division.cuerpo.cicloNuevoId as string;
  }

  async function cerrar(cicloId: string) {
    const cosecha = await propietario.post('/api/cultivos/cosechas', {
      ...{ cicloId, fecha: '2026-09-15', bodegaId },
      renglones: [{ articuloId: maizId, cantidad: '100', metodoDeMedicion: 'bascula' }],
    });
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    await volverACerrar(cicloId);
    return cosecha.cuerpo.id as string;
  }

  async function volverACerrar(cicloId: string) {
    const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: hoy() });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }

  async function reabrir(cicloId: string) {
    const respuesta = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltó un costo' });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    return respuesta.cuerpo as { avisos: Array<{ codigo: string; mensaje: string }> };
  }

  const costos = async (cicloId: string) => (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
  const centavos = async (cicloId: string) => Math.round(Number((await costos(cicloId)).costoReal) * 100);

  /** Los ajustes de la división de la que salió el ciclo, en orden; `compensa` dice si regularizan otro. */
  const ajustesDe = (cicloNuevoId: string) =>
    comoPropietario<{ tratamiento: string; monto: string; compensa: boolean }>(
      `select a.tratamiento, a.monto::text, a.restituye_a_id is not null as compensa
         from cultivos.ajustes_de_division a join cultivos.divisiones_de_ciclo d on d.id = a.division_id
        where d.ciclo_nuevo_id = $1 order by a.creado_en, a.tratamiento`,
      [cicloNuevoId],
    );

  return {
    ...{ escenario, propietario, cuentas, crearRubro, aplicar, comprar, cicloAplicado, dividir, cerrar },
    ...{ volverACerrar, reabrir, costos, centavos, ajustesDe },
  };
}
