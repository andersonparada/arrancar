import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { AccesoAlOrigen, VistaDeAsignaciones } from '../aplicacion/dto/asignacion.dto.js';
import { PERMISO_VER_COSTOS } from './vista-de-costos.js';

/** Para cada módulo dueño: apagado en la cuenta, sin su `.ver`, o permitido. */
function accesoA(contexto: ReturnType<typeof contextoDe>, modulo: string, permiso: string): AccesoAlOrigen {
  if (!contexto.modulosActivos.has(modulo)) return 'modulo_apagado';
  return contexto.permisos.has(permiso) ? 'permitido' : 'sin_permiso';
}

/**
 * Quién mira la bandeja y las asignaciones (S-2): si ve costos y qué tanto del Libro de compras y de Bancos
 * (`.ver` del módulo dueño y que esté activo). El servidor decide; el cliente solo oculta.
 */
export function vistaDeAsignacionesDe(solicitud: FastifyRequest): VistaDeAsignaciones {
  const contexto = contextoDe(solicitud);
  return {
    verCostos: contexto.permisos.has(PERMISO_VER_COSTOS),
    libro: accesoA(contexto, 'libro-de-compras', 'libro-de-compras.documentos.ver'),
    bancos: accesoA(contexto, 'bancos', 'bancos.movimientos.ver'),
    contratos: accesoA(contexto, 'parcelas', 'parcelas.contratos.ver'),
  };
}
