import { UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { ConfirmadorDeFila } from '../aplicacion/casos-uso/bandeja/confirmador-de-fila.js';
import { RegistrarDteEmitidos } from '../aplicacion/casos-uso/bandeja/registrar-dte-emitidos.js';
import type { DatosDelDte, DteEmitido } from '../dominio/bandeja/dte-emitido.js';
import { filaDePrueba } from './datos-de-dte.soporte.js';
import {
  AutorizacionesEnMemoria,
  ConsultasDeLaBandejaEnMemoria,
  CreadorDeClientesEnMemoria,
  RepositorioDeLotesEnMemoria,
} from './dobles-de-la-bandeja.soporte.js';
import { armarEscenarioDeVentas, CLIENTE, CONCEPTO } from './escenario-de-ventas.soporte.js';

/**
 * El escenario de ventas con la bandeja de DTE emitidos armada: un cliente por NIT, un concepto propuesto, y los casos
 * de uso de registrar filas de la bandeja con todo en memoria.
 */
export function armarEscenarioDeRegistro() {
  const e = armarEscenarioDeVentas();
  const consultas = new ConsultasDeLaBandejaEnMemoria();
  consultas.clientes.set('576937K', { id: CLIENTE, activo: true });
  consultas.primerConcepto = { id: CONCEPTO, tipo: 'bien' };
  const autorizaciones = new AutorizacionesEnMemoria();
  const creador = new CreadorDeClientesEnMemoria();
  const confirmador = new ConfirmadorDeFila({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    filas: e.filasDeLaBandeja,
    lotes: new RepositorioDeLotesEnMemoria(),
    autorizaciones,
    consultasDeLaBandeja: consultas,
    creadorDeClientes: creador,
    datosDeLaEmpresa: e.empresa,
    registrar: e.registrar,
  });
  const registrador = new RegistrarDteEmitidos({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    filas: e.filasDeLaBandeja,
    confirmador,
    interpretarError: () => null,
  });

  /** Una fila pendiente de la bandeja con lo que el usuario ya completó. */
  const agregar = async (cambios: Partial<DatosDelDte> = {}, borrador: Parameters<DteEmitido['completar']>[0] = {}) => {
    const fila = filaDePrueba(cambios);
    fila.completar(borrador);
    await e.filasDeLaBandeja.agregar(fila);
    return fila;
  };

  const registrarFilas = (ids: string[], extra: { clientesNuevos?: Record<string, never>; puede?: boolean } = {}) =>
    registrador.ejecutar(e.operador, {
      ids,
      clientesNuevos: extra.clientesNuevos ?? {},
      puedeCrearClientes: extra.puede ?? true,
    });

  return { e, consultas, autorizaciones, creador, agregar, registrarFilas };
}

export type EscenarioDeRegistro = ReturnType<typeof armarEscenarioDeRegistro>;
