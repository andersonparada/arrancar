import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { LineaPorDevolver, NuevaSolicitud } from '../../puertos/puertos-de-embargos.js';
import { RECURSO_DE_AUTORIZACIONES, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Solicitud = Omit<NuevaSolicitud, 'id' | 'monto'>;

/** Deja por autorizar una devolución con las líneas de las que sale: el monto es su suma. */
export async function guardarLaDevolucion(
  { devoluciones, autorizaciones, auditoria }: DependenciasDeEmbargos,
  solicitud: Solicitud,
  lineas: readonly LineaPorDevolver[],
) {
  const id = Identificador.nuevo().valor;
  const monto = deCentavos(lineas.reduce((suma, linea) => suma + linea.monto, 0));
  await autorizaciones.solicitar({ ...solicitud, id, monto });
  const { empresaId, descuentoId, localidadId, grupoDePagoId } = solicitud;
  await devoluciones.guardarLineas({ empresaId, descuentoId, localidadId, grupoDePagoId }, id, lineas);
  const creada = await autorizaciones.obtener(id);
  await auditoria.registrar({
    recurso: RECURSO_DE_AUTORIZACIONES,
    registroId: id,
    accion: 'crear',
    anterior: creada,
  });
  return creada!;
}
