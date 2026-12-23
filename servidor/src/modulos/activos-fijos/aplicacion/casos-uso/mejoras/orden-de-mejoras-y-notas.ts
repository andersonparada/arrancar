import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FechaAnteriorALaNota } from '../../../dominio/errores-de-salida.js';
import { fechaDeEfectoDeNota } from '../../../dominio/fecha-de-efecto-de-nota.js';
import type { LineaCapitalizable } from '../../../dominio/linea-capitalizable.js';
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

/**
 * Una mejora o rebaja que junta notas de crédito no se fecha antes de la fecha de efecto de ninguna: la mayor entre su
 * emisión y el inicio de la empresa (CT-ORI-g, C-7).
 * @throws FechaAnteriorALaNota con la de la nota más reciente.
 */
export async function exigirFechaDesdeLasNotas(
  { cargaInicial }: DependenciasDeMejoras,
  operador: Operador,
  { fecha, lineas }: { fecha: string; lineas: Iterable<LineaCapitalizable> },
) {
  const notas = [...lineas].filter((linea) => linea.tipoDeDocumento === 'nota_de_credito');
  if (notas.length === 0) return;
  const { fechaDeInicio } = await cargaInicial.obtener(operador);
  const efectos = notas.map(({ fechaEmision }) => fechaDeEfectoDeNota(fechaEmision, fechaDeInicio).fecha);
  const ultima = efectos.sort().at(-1)!;
  if (fecha < ultima) throw new FechaAnteriorALaNota(ultima);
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
