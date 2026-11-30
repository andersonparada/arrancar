import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ResultadoDelConteoDto, SolicitudDeConteo } from '../../dto/inventario.dto.js';
import type { ActivoLeido } from '../../puertos/consultas-inventarios.js';
import type { DependenciasDeInventarios } from './dependencias-de-inventarios.js';

const CODIGO_MAXIMO = 60;
const DESCRIPCION_MAXIMA = 300;

async function avisoDe(dependencias: DependenciasDeInventarios, activo: ActivoLeido | null, codigoLeido: string) {
  if (!activo) return `No hay un activo con el código ${codigoLeido}.`;
  const localidad = activo.localidadId ? await dependencias.ubicaciones.localidad(activo.localidadId) : null;
  const deDonde = localidad ? `: es de la localidad ${localidad.nombre}` : '';
  return `${activo.codigo} no es de la lista de este inventario${deDonde}.`;
}

function descripcionDelSobrante(
  solicitud: SolicitudDeConteo,
  { activo, codigoLeido }: { activo: ActivoLeido | null; codigoLeido: string },
): string {
  const propia = solicitud.descripcion?.trim();
  return (propia || `${activo?.descripcion ?? 'Activo no registrado'} (${codigoLeido})`).slice(0, DESCRIPCION_MAXIMA);
}

/**
 * Lo leído no está en la lista del inventario: se anota como sobrante con su código y se dice de dónde es (diseño
 * §6.10). Quien cuenta decide después si lo regulariza.
 */
export async function anotarComoSobrante(
  dependencias: DependenciasDeInventarios,
  pedido: { operador: Operador; solicitud: SolicitudDeConteo; activo: ActivoLeido | null },
): Promise<ResultadoDelConteoDto> {
  const { repositorio, consultas } = dependencias;
  const { operador, solicitud, activo } = pedido;
  const codigoLeido = (activo?.codigo ?? solicitud.codigo ?? solicitud.activoId ?? '').slice(0, CODIGO_MAXIMO);
  const descripcion = descripcionDelSobrante(solicitud, { activo, codigoLeido });
  const [id] = await repositorio.agregarSobrantes([
    { inventarioId: solicitud.inventarioId, empresaId: operador.empresaId, descripcion, codigoLeido },
  ]);
  return {
    tipo: 'sobrante',
    sobrante: await consultas.sobrante(id!),
    aviso: await avisoDe(dependencias, activo, codigoLeido),
    conteo: await consultas.conteo(solicitud.inventarioId),
  };
}
