import { calcularInteresDePartes, type InteresCalculado } from '../../../dominio/intereses/calculo-de-interes.js';
import { pactoQueRige, type Pacto } from '../../../dominio/intereses/pacto.js';
import type {
  CargoCapital,
  Liquidacion,
  RepositorioDeIntereses,
  RepositorioDePactos,
} from '../../puertos/puertos-de-intereses.js';
import type { ParteDelCargo } from '../../../dominio/intereses/partes-del-cargo.js';

/** El cargo con lo que sus partes con pacto suman: la venta más antigua y el vencimiento que primero llegó. */
export interface CargoConInteres extends Omit<CargoCapital, 'partes'> {
  emision: string;
  vencimiento: string;
  capitalCentavos: number;
}

interface ParteConPacto {
  parte: ParteDelCargo;
  pacto: Pacto;
}

/** El interés de un cargo con pacto: lo corrido, lo ya cobrado o perdonado y lo que falta. */
export interface InteresDelCargo {
  cargo: CargoConInteres;
  /** El del vencimiento más antiguo. */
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

function cargoConInteres({ partes: _partes, ...cargo }: CargoCapital, conPacto: ParteConPacto[]): CargoConInteres {
  return {
    ...cargo,
    emision: conPacto.map(({ parte }) => parte.emision).sort()[0]!,
    vencimiento: conPacto[0]!.parte.vencimiento,
    capitalCentavos: conPacto.reduce((suma, { parte }) => suma + parte.capitalCentavos, 0),
  };
}

function interesDe(
  cargo: CargoCapital,
  conPacto: ParteConPacto[],
  { hasta, liquidadas }: { hasta: string; liquidadas: Liquidacion[] },
): InteresDelCargo {
  const calculo = calcularInteresDePartes(
    conPacto.map(({ parte, pacto }) => ({ ...parte, diasDeGracia: pacto.diasDeGracia, tasaAnual: pacto.tasaAnual })),
    hasta,
  );
  const documentadoCentavos = sumaDe(liquidadas, 'documentado');
  const condonadoCentavos = sumaDe(liquidadas, 'condonado');
  const resto = calculo.interesCentavos - documentadoCentavos - condonadoCentavos;
  return {
    ...{ cargo: cargoConInteres(cargo, conPacto), pacto: conPacto[0]!.pacto, calculo },
    ...{ documentadoCentavos, condonadoCentavos },
    pendienteCentavos: Math.max(0, resto),
    deMasCentavos: Math.max(0, documentadoCentavos - calculo.interesCentavos),
    documentosDeInteres: [...new Set(liquidadas.flatMap((l) => l.documentoDeInteresId ?? []))],
  };
}

/** Las partes de un cargo de ventas posteriores a un pacto de su cliente. */
const partesConPacto = (cargo: CargoCapital, pactos: Pacto[]): ParteConPacto[] => {
  const delCliente = pactos.filter((p) => p.clienteId === cargo.clienteId);
  return cargo.partes.flatMap((parte) => {
    const pacto = pactoQueRige(delCliente, parte.emision);
    return pacto ? [{ parte, pacto }] : [];
  });
};

export interface ConsultaDeCargos {
  clienteId?: string;
  hasta: string;
  /**
   * En las consultas a una fecha no se resta lo cobrado o condonado después de ella. Al cobrar o perdonar se cuenta
   * todo, para no hacerlo dos veces con un documento de fecha anterior.
   */
  soloHastaElCorte?: boolean;
}

/**
 * El interés a una fecha de los cargos de un cliente (o de todos). Solo los de ventas posteriores a un pacto: sin
 * pacto escrito no hay interés. Un cargo sin nada corrido ni cobrado no sale.
 */
export async function interesDeLosCargos(
  repositorios: { intereses: RepositorioDeIntereses; pactos: RepositorioDePactos },
  { clienteId, hasta, soloHastaElCorte = false }: ConsultaDeCargos,
): Promise<InteresDelCargo[]> {
  const pactos = await repositorios.pactos.listar(clienteId);
  if (pactos.length === 0) return [];
  const conPacto = (await repositorios.intereses.cargos(clienteId))
    .map((cargo) => ({ cargo, partes: partesConPacto(cargo, pactos) }))
    .filter(({ partes }) => partes.length > 0);
  const todas = await repositorios.intereses.liquidaciones(conPacto.map(({ cargo }) => cargo.id));
  const liquidadas = soloHastaElCorte ? todas.filter((l) => l.hasta <= hasta) : todas;
  return conPacto
    .map(({ cargo, partes }) =>
      interesDe(cargo, partes, { hasta, liquidadas: liquidadas.filter((l) => l.cargoId === cargo.id) }),
    )
    .filter((i) => i.calculo.interesCentavos > 0 || i.documentadoCentavos + i.condonadoCentavos > 0);
}
