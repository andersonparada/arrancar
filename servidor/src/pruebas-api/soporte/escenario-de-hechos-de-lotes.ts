/** Una empresa con Producción y Contabilidad, sus cuentas de lotes enlazadas y quien aprueba las pérdidas. */
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import { saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import type { EntornoApi } from './entorno-api.js';
import { fijarVariable } from './escenario-de-ajustes.js';
import { enlazar, prepararHechosDeInventarios } from './escenario-de-hechos-de-inventarios.js';
import { usuarioConBodegas } from './escenario-de-lotes.js';
import { conUnidades } from './escenario-de-produccion.js';

type Nombre = 'materia' | 'producto' | 'manoDeObra' | 'indirectos' | 'variacion' | 'perdidas';
type Base = Awaited<ReturnType<typeof prepararHechosDeInventarios>>;

async function crearCuenta(base: Base, codigo: string, datos: { nombre: string; rubro: string; naturaleza?: string }) {
  const respuesta = await base.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre: datos.nombre, rubro: datos.rubro, esDeDetalle: true, claseDeFlujo: 'operacion' },
    naturaleza: datos.naturaleza ?? 'deudora',
    tipo: datos.rubro === 'inventarios' ? 'balance' : 'resultados',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function prepararCuentasDeProduccion(base: Base): Promise<Record<Nombre, string>> {
  const costo = { rubro: 'costo_de_produccion', naturaleza: 'acreedora' };
  const cuentas = {
    materia: base.cuentas.inventario,
    producto: await crearCuenta(base, '1.8', { nombre: 'Producto terminado', rubro: 'inventarios' }),
    manoDeObra: await crearCuenta(base, '6.7', { nombre: 'Mano de obra pasada', ...costo }),
    indirectos: await crearCuenta(base, '6.8', { nombre: 'Indirectos pasados', ...costo }),
    variacion: await crearCuenta(base, '6.9', { nombre: 'Variación de producción', rubro: 'costo_de_produccion' }),
    perdidas: base.cuentas.noDeducible,
  };
  // Los ingredientes de las pruebas entran como entradas manuales.
  const propia = await crearCuenta(base, '1.9', { nombre: 'Producción propia', rubro: 'inventarios' });
  const enlaces: [string, string, string | null][] = [
    ['inventario', cuentas.producto, 'producto_terminado'],
    ['costos_pasados_a_produccion', cuentas.manoDeObra, 'mano_de_obra'],
    ['costos_pasados_a_produccion', cuentas.indirectos, 'gastos_indirectos'],
    ['variacion_de_produccion', cuentas.variacion, null],
    ['entradas_sin_compra', propia, 'produccion_propia'],
  ];
  for (const [rol, cuentaId, llave] of enlaces) {
    const respuesta = await enlazar(base.propietario, rol, { cuentaId, llave });
    expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
  }
  return cuentas;
}

/** `aprobador` cambia cuando un archivo arma varias empresas: los nombres de usuario se agotan. */
export async function armarHechosDeLotes(
  entorno: EntornoApi,
  nombre: string,
  { otrosModulos = [] as string[], aprobador: nombreDeQuienAprueba = 'Berta' } = {},
) {
  const modulosExtra = ['produccion', ...otrosModulos];
  const base = await prepararHechosDeInventarios(entorno, nombre, { modulosExtra });
  const { cuenta, referencias, bodegaId } = base.e;
  const e = await conUnidades({ cuenta, referencias, bodegaId });
  await fijarVariable(entorno, e, { clave: 'produccion.costos.incluir_mano_de_obra', valor: true });
  const cuentas = await prepararCuentasDeProduccion(base);
  const permisos = ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar'];
  const quien = { nombres: nombreDeQuienAprueba, permisos, bodegaIds: [e.bodegaId] };
  const aprobador = await usuarioConBodegas(entorno, e, quien);

  /** Lo que cambió cada cuenta, en centavos (Debe menos Haber), al hacer `trabajo`. */
  async function cambios(nombres: Nombre[], trabajo: () => Promise<unknown>) {
    const saldos = () => Promise.all(nombres.map((uno) => saldoDeLaCuenta(cuentas[uno])));
    const antes = await saldos();
    await trabajo();
    return (await saldos()).map((saldo, indice) => saldo - antes[indice]!);
  }

  const hechosSinContabilizar = () =>
    comoPropietario(
      `select nombre, error_codigo, error_detalle from contabilidad.hechos where empresa_id = $1 and estado = 'con_error'`,
      [e.cuenta.empresaId],
    );

  return { base, e, aprobador, cambios, hechosSinContabilizar };
}
