import { expect } from 'vitest';
import { hashDeAutorizacionDeVenta } from '../../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';
import type { ClienteApi } from './cliente-api.js';
import { CONTRASENA_DE_PRUEBA } from './escenarios.js';

export interface AceptacionPorPedir {
  cajaId: string;
  turnoId: string;
  /** La venta o el recibo que se anula. */
  documentoId: string;
  medioId: string;
  centavos: number;
  /** El responsable del turno abierto. */
  usuario: string;
}

/** El responsable del turno acepta que la devolución salga de él (`aceptar_devolucion`, S-10). */
export async function aceptarDevolucion(solicita: ClienteApi, datos: AceptacionPorPedir): Promise<string> {
  const { cajaId, turnoId, documentoId, medioId, centavos, usuario } = datos;
  const respuesta = await solicita.post('/api/cuentas-por-cobrar/autorizaciones', {
    cajaId,
    accion: 'aceptar_devolucion',
    usuario,
    contrasena: CONTRASENA_DE_PRUEBA,
    monto: (centavos / 100).toFixed(2),
    hashDeOperacion: hashDeAutorizacionDeVenta({
      accion: 'aceptar_devolucion',
      cajaId,
      referencia: `${turnoId}|${documentoId}|${medioId}:${centavos}`,
      montoEnCentavos: centavos,
    }),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.autorizacionId as string;
}
