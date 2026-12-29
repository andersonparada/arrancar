import type { ArchivosXml } from '../../../core/compartido/aplicacion/archivos-xml.js';
import type { Auditoria } from '../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CifradorDeSecretos } from '../../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import type { LectorDeXml } from '../puertos/lector-de-xml.js';
import type { RepositorioDeConexiones } from '../puertos/repositorio-de-conexiones.js';
import type { CambiosDelEnvio, RepositorioDelEnvio, Tomada } from '../puertos/repositorio-del-envio.js';
import type { CertificadoresDisponibles, NitDeLaEmpresa } from '../puertos/servicios-de-conexion.js';
import type { AvisoAlDueno, PdfDeFactura, PoliticaDeEnvio } from '../puertos/servicios-del-envio.js';
import { TomaPerdida } from './errores.js';

export interface DependenciasDelMotor {
  unidadDeTrabajo: UnidadDeTrabajo;
  envio: RepositorioDelEnvio;
  conexiones: Pick<RepositorioDeConexiones, 'consultar' | 'credenciales' | 'cambiar'>;
  certificadores: Pick<CertificadoresDisponibles, 'de'>;
  cifrador: CifradorDeSecretos;
  nit: NitDeLaEmpresa;
  politica: PoliticaDeEnvio;
  archivos: ArchivosXml;
  lector: LectorDeXml;
  auditoria: Auditoria;
  dueno: AvisoAlDueno;
  pdf: PdfDeFactura;
  /** Al registro seguro del servidor: lo que el motor resuelve solo, pero alguien tiene que poder ver. */
  alFallar: (error: unknown) => void;
}

/** Escribe dentro de la unidad de trabajo en curso; si el turno se perdió, deshace todo lo de esa unidad. */
export async function cambiarConMiToma(
  envio: RepositorioDelEnvio,
  tomada: Tomada,
  cambios: CambiosDelEnvio,
): Promise<void> {
  if (!(await envio.cambiar(tomada, cambios))) throw new TomaPerdida();
}
