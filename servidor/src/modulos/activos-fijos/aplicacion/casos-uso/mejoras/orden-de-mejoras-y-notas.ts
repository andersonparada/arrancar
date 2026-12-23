import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MejoraAnteriorAUnaNota, NotaAnteriorAUnaMejora } from '../../../dominio/errores-de-mejora.js';
import type { MejoraDto } from '../../dto/mejora.dto.js';
import type { DependenciasDeMejoras } from './dependencias-de-mejoras.js';

/** El activo y la fecha de la mejora o de la nota de crédito que se quiere registrar. */
interface Pedida {
  activoId: string;
  fecha: string;
}

/**
 * Una nota de crédito no se fecha antes de una mejora vigente que suma (CT-ORI-e, P-1).
 * @throws NotaAnteriorAUnaMejora con la fecha de la más reciente.
 */
export async function exigirNotaDespuesDeLasMejoras(dependencias: DependenciasDeMejoras, pedida: Pedida) {
  const posteriores = await vigentesPosteriores(dependencias, pedida);
  const ultima = fechaMasReciente(posteriores.filter((mejora) => aCentavos(mejora.monto) > 0));
  if (ultima) throw new NotaAnteriorAUnaMejora(ultima);
}

/**
 * Una mejora que suma no se fecha antes de una nota de crédito vigente que pasó del valor en libros, contable o fiscal
 * (CT-ORI-e, C-6): el exceso dependería del orden de registro. Cuentan también los tramos ya sustituidos.
 * @throws MejoraAnteriorAUnaNota con la fecha de la más reciente.
 */
export async function exigirMejoraAntesDeLasNotas(dependencias: DependenciasDeMejoras, pedida: Pedida) {
  const posteriores = await vigentesPosteriores(dependencias, pedida);
  const conExceso: MejoraDto[] = [];
  for (const nota of posteriores.filter((mejora) => aCentavos(mejora.monto) < 0)) {
    const { contableCentavos, fiscalCentavos } = await dependencias.tramos.excesosDeMejora(nota.id);
    if (contableCentavos > 0 || fiscalCentavos > 0) conExceso.push(nota);
  }
  const ultima = fechaMasReciente(conExceso);
  if (ultima) throw new MejoraAnteriorAUnaNota(ultima);
}

async function vigentesPosteriores({ consultasDeMejoras }: DependenciasDeMejoras, { activoId, fecha }: Pedida) {
  const mejoras = await consultasDeMejoras.deActivo(activoId);
  return mejoras.filter((mejora) => mejora.estado === 'vigente' && mejora.fecha > fecha);
}

const fechaMasReciente = (mejoras: readonly MejoraDto[]): string | undefined =>
  mejoras
    .map((mejora) => mejora.fecha)
    .sort()
    .at(-1);
