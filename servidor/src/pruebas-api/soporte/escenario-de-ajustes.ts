import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { crearBodega, entrada, prepararKardex, type EscenarioDeKardex } from './escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './escenarios.js';

export const AJUSTES = '/api/inventarios/ajustes';

/** Una línea de ajuste del artículo; la cantidad va con signo (negativa, faltante). */
export interface LineaDePrueba {
  articuloId: string;
  cantidad: string;
  causa?: string;
  movimientoDeOrigenId?: string;
  soporteNumero?: string;
  costoTotal?: string;
  unidadId?: string;
  loteId?: string;
}

/** Registra un ajuste de un solo día en una bodega; la causa por omisión sigue el signo de la cantidad. */
export function registrarAjuste(
  cliente: ClienteApi,
  datos: { bodegaId: string; fecha: string; lineas: LineaDePrueba[]; observaciones?: string },
) {
  return cliente.post(AJUSTES, {
    fecha: datos.fecha,
    bodegaId: datos.bodegaId,
    observaciones: datos.observaciones ?? null,
    lineas: datos.lineas.map((linea) => ({
      loteId: null,
      unidadId: null,
      movimientoDeOrigenId: null,
      soporteNumero: null,
      costoTotal: null,
      observacion: null,
      causa: linea.cantidad.startsWith('-') ? 'sin_causa_exceptuada' : 'sobrante',
      ...linea,
    })),
  });
}

export const aprobarAjuste = (cliente: ClienteApi, ajusteId: string) =>
  cliente.post(`${AJUSTES}/${ajusteId}/aprobar`, {});

export const rechazarAjuste = (cliente: ClienteApi, ajusteId: string, motivo = 'Ya se contó') =>
  cliente.post(`${AJUSTES}/${ajusteId}/rechazar`, { motivo });

export const anularAjuste = (cliente: ClienteApi, ajusteId: string, motivo = 'Se registró mal') =>
  cliente.post(`${AJUSTES}/${ajusteId}/anular`, { motivo });

/** Fija (o quita, con `valor: null`) una variable de configuración de la empresa del escenario; solo lo hace el soporte. */
export async function fijarVariable(
  entorno: EntornoApi,
  e: Pick<EscenarioDeKardex, 'cuenta'>,
  variable: { clave: string; valor: unknown },
): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const ruta = `/api/configuracion/${variable.clave}`;
  const motivo = 'Cambio de la prueba';
  const cambio =
    variable.valor === null
      ? await entorno.soporte.delete(`${ruta}?nivel=empresa&motivo=${encodeURIComponent(motivo)}`)
      : await entorno.soporte.put(ruta, { nivel: 'empresa', valor: variable.valor, motivo });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

/** Cambia el régimen de IVA de la empresa del escenario por el formulario de Empresas (persona jurídica). */
export async function fijarRegimenDeIva(e: Pick<EscenarioDeKardex, 'cuenta'>, regimenIva: string): Promise<void> {
  const { propietario, empresaId } = e.cuenta;
  const respuesta = await propietario.put(`/api/empresas/${empresaId}`, {
    nombre: 'Empresa de ajustes',
    secciones: { 'libro-de-compras': { tipoDePersona: 'juridica', regimenIva } },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** Una salida especial de un solo renglón. */
export function salidaEspecial(
  cliente: ClienteApi,
  datos: {
    bodegaId: string;
    fecha: string;
    articuloId: string;
    cantidad: string;
    causa?: string;
    cambios?: Record<string, unknown>;
  },
) {
  return cliente.post('/api/inventarios/salidas-especiales', {
    fecha: datos.fecha,
    bodegaId: datos.bodegaId,
    causa: datos.causa ?? 'retiro_del_dueno',
    soporte: 'Autorización del gerente',
    entregadoA: null,
    observaciones: null,
    serieFel: null,
    numeroFel: null,
    autorizacionFel: null,
    renglones: [
      { articuloId: datos.articuloId, loteId: null, unidadId: null, costoTotal: null, cantidad: datos.cantidad },
    ],
    ...datos.cambios,
  });
}

/** La cuenta de los ajustes: una bodega con 100 lb a Q2.00, otra bodega y cuatro usuarios con distintos permisos. */
export interface EscenarioDeAjustesApi {
  e: EscenarioDeKardex;
  bodegaAjena: string;
  /** Aprueba, anula y ve todo, con costos. */
  aprobador: ClienteApi;
  /** Solo registra y ve, y solo en la bodega que se le asignó. */
  soloRegistra: ClienteApi;
  /** Registra y ve, pero sin ninguna bodega asignada. */
  sinAcceso: ClienteApi;
  /** Ve los ajustes de todas las bodegas, sin costos. */
  sinCostos: ClienteApi;
}

export async function prepararAjustes(entorno: EntornoApi, nombre: string): Promise<EscenarioDeAjustesApi> {
  const e = await prepararKardex(entorno, nombre);
  const propietario = e.cuenta.propietario;
  const bodegaAjena = await crearBodega(propietario);
  await entrada(propietario, {
    bodegaId: e.bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '100', costoTotal: '200.00' }],
  });
  const usuario = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, e.cuenta, { nombres: `${nombres} ${nombre}`, apellidos: 'Ajustes', permisos });
  const aprobador = await usuario('Aprueba', [
    'inventarios.ajustes.ver',
    'inventarios.ajustes.aprobar',
    'inventarios.ajustes.anular',
    'inventarios.ajustes.facturar',
    'inventarios.existencias.ver',
    'inventarios.costos.ver',
    'inventarios.bodegas.ver-todas',
  ]);
  const soloRegistra = await usuario('Registra', ['inventarios.ajustes.crear', 'inventarios.ajustes.ver']);
  const sinAcceso = await usuario('Sin acceso', ['inventarios.ajustes.crear', 'inventarios.ajustes.ver']);
  const sinCostos = await usuario('Sin costos', ['inventarios.ajustes.ver', 'inventarios.bodegas.ver-todas']);
  const id = (await soloRegistra.get('/api/sesion')).cuerpo.usuario.id as string;
  const accesos = await propietario.put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds: [e.bodegaId] });
  expect(accesos.estado).toBe(200);
  return { e, bodegaAjena, aprobador, soloRegistra, sinAcceso, sinCostos };
}
