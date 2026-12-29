import { calcularInteres, type InteresCalculado } from '../../../dominio/intereses/calculo-de-interes.js';
import { pactoQueRige, type Pacto } from '../../../dominio/intereses/pacto.js';
import type {
  CargoCapital,
  Liquidacion,
  RepositorioDeIntereses,
  RepositorioDePactos,
} from '../../puertos/puertos-de-intereses.js';

/** El interés de un cargo con pacto: lo corrido, lo ya cobrado o perdonado y lo que falta. */
export interface InteresDelCargo {
  cargo: CargoCapital;
  pacto: Pacto;
  calculo: InteresCalculado;
  documentadoCentavos: number;
  condonadoCentavos: number;
  pendienteCentavos: number;
  /** Lo cobrado de más porque después bajó el capital (una nota o una devolución): se corrige con nota de crédito. */
  deMasCentavos: number;
  /** Los documentos que ya cobran interés de este cargo: al repartir un pago van primero (Código Civil, art. 1407). */
  documentosDeInteres: string[];
}

const sumaDe = (liquidaciones: Liquidacion[], tipo: Liquidacion['tipo']): number =>
  liquidaciones.filter((l) => l.tipo === tipo).reduce((suma, l) => suma + l.importeCentavos, 0);

function interesDe(cargo: CargoCapital, pacto: Pacto, contexto: { hasta: string; liquidadas: Liquidacion[] }) {
  const { hasta, liquidadas } = contexto;
  const calculo = calcularInteres({ ...cargo, diasDeGracia: pacto.diasDeGracia, tasaAnual: pacto.tasaAnual }, hasta);
  const documentadoCentavos = sumaDe(liquidadas, 'documentado');
  const condonadoCentavos = sumaDe(liquidadas, 'condonado');
  const resto = calculo.interesCentavos - documentadoCentavos - condonadoCentavos;
  return {
    ...{ cargo, pacto, calculo, documentadoCentavos, condonadoCentavos },
    pendienteCentavos: Math.max(0, resto),
    deMasCentavos: Math.max(0, documentadoCentavos - calculo.interesCentavos),
    documentosDeInteres: liquidadas.flatMap((l) => l.documentoDeInteresId ?? []),
  };
}

/**
 * El interés a una fecha de los cargos de un cliente (o de todos). Solo los de ventas posteriores a un pacto: sin
 * pacto escrito no hay interés. Un cargo sin nada corrido ni cobrado no sale.
 */
export async function interesDeLosCargos(
  repositorios: { intereses: RepositorioDeIntereses; pactos: RepositorioDePactos },
  { clienteId, hasta }: { clienteId?: string; hasta: string },
): Promise<InteresDelCargo[]> {
  const pactos = await repositorios.pactos.listar(clienteId);
  if (pactos.length === 0) return [];
  const conPacto = (await repositorios.intereses.cargos(clienteId)).flatMap((cargo) => {
    const pacto = pactoQueRige(
      pactos.filter((p) => p.clienteId === cargo.clienteId),
      cargo.emision,
    );
    return pacto ? [{ cargo, pacto }] : [];
  });
  const liquidadas = await repositorios.intereses.liquidaciones(conPacto.map(({ cargo }) => cargo.id));
  return conPacto
    .map(({ cargo, pacto }) =>
      interesDe(cargo, pacto, { hasta, liquidadas: liquidadas.filter((l) => l.cargoId === cargo.id) }),
    )
    .filter((i) => i.calculo.interesCentavos > 0 || i.documentadoCentavos + i.condonadoCentavos > 0);
}
