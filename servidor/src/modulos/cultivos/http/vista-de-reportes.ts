import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { AccesoAlOrigen } from '../aplicacion/dto/asignacion.dto.js';
import type { VistaDeReporte } from '../aplicacion/dto/reporte.dto.js';
import { PERMISO_VER_COSTOS } from './vista-de-costos.js';

type Contexto = ReturnType<typeof contextoDe>;

/** Para cada módulo ajeno: apagado en la cuenta, sin su `.ver`, o permitido. */
function accesoA(contexto: Contexto, modulo: string, permiso: string): AccesoAlOrigen {
  if (!contexto.modulosActivos.has(modulo)) return 'modulo_apagado';
  return contexto.permisos.has(permiso) ? 'permitido' : 'sin_permiso';
}

const veTodo = (contexto: Contexto, recurso: string): boolean =>
  contexto.recursosAlcanceTotal?.includes(recurso) ?? false;

/**
 * Quién mira un reporte: si ve el dinero (`costos.ver`), si ve todas las bodegas y todas las cajas (de eso depende el
 * aviso «solo incluye lo que usted ve») y qué ofrece de Libro de compras y de Bancos. El servidor decide.
 */
export function vistaDeReportesDe(solicitud: FastifyRequest): VistaDeReporte {
  const contexto = contextoDe(solicitud);
  return {
    verCostos: contexto.permisos.has(PERMISO_VER_COSTOS),
    veTodasLasBodegas: veTodo(contexto, 'inventarios.bodegas'),
    veTodasLasCajas: veTodo(contexto, 'cuentas-por-cobrar.cajas'),
    ventas: accesoA(contexto, 'cuentas-por-cobrar', 'cuentas-por-cobrar.ventas.ver'),
    libro: accesoA(contexto, 'libro-de-compras', 'libro-de-compras.documentos.ver'),
    bancos: accesoA(contexto, 'bancos', 'bancos.movimientos.ver'),
  };
}
