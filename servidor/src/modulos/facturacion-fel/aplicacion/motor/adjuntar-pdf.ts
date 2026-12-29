import { recursoDeSusArchivos } from '../../dominio/solicitud/solicitud.js';
import type { Tomada } from '../puertos/repositorio-del-envio.js';
import type { DependenciasDelMotor } from './dependencias.js';
import type { Llamada } from './preparar-llamada.js';

/** Opcional y posterior: si no llega o no se acepta, la factura sigue valiendo y «el PDF no está disponible». */
export async function adjuntarPdf(
  { unidadDeTrabajo, envio, pdf }: DependenciasDelMotor,
  tomada: Tomada,
  { certificador, acceso, operador }: Llamada,
): Promise<void> {
  if (!certificador.capacidades.pdf || tomada.operacion !== 'emitir') return;
  try {
    const actual = await unidadDeTrabajo.ejecutar(operador, () => envio.buscar(tomada.id));
    if (actual?.estado !== 'certificada') return;
    const contenido = await certificador.descargarPdf(actual.autorizacion!, acceso);
    if (!contenido) return;
    await pdf.guardar(operador, { contenido, recurso: recursoDeSusArchivos(actual), solicitudId: tomada.id });
  } catch {
    return;
  }
}
