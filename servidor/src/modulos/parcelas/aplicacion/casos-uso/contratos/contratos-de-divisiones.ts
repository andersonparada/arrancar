import { divisionesDe } from '../../../dominio/divisiones-de-la-rama.js';
import { contratoVigenteEn } from '../../../dominio/vigencia-de-contrato.js';
import type { DependenciasDeCobertura } from '../../cobertura-de-contratos.js';
import type { ContratoDto } from '../../dto/contrato.dto.js';

export interface ContratoDeDivision {
  contratoId: string;
  numero: number;
  /** Los nombres de las divisiones que tiene el contrato dentro de la tierra pedida, en orden. */
  parcelaNombres: string[];
}

const tieneRenta = (contrato: ContratoDto): boolean => contrato.clase !== 'aparceria' && contrato.formaDeRenta !== null;

/**
 * Los contratos con renta, vigentes en la fecha, sobre divisiones de las parcelas pedidas que no están entre ellas: uno
 * por contrato, con todas sus divisiones. No entran los que también incluyen a una de las pedidas.
 */
export class ContratosDeDivisiones {
  constructor(private readonly dependencias: DependenciasDeCobertura) {}

  async ejecutar({ parcelaIds, fecha }: { parcelaIds: string[]; fecha: string }): Promise<ContratoDeDivision[]> {
    const { ramas, consultasDeContratos } = this.dependencias;
    const pedidas = new Set(parcelaIds);
    const divisiones = divisionesDe(parcelaIds, await ramas.de(parcelaIds, fecha)).filter(
      ({ parcelaId }) => !pedidas.has(parcelaId),
    );
    const contratos = await consultasDeContratos.recibidosSobre(divisiones.map(({ parcelaId }) => parcelaId));
    return contratos.flatMap((contrato) => {
      const suyas = new Set(contrato.parcelas.map(({ parcelaId }) => parcelaId));
      const parcelaNombres = divisiones
        .filter(({ parcelaId }) => suyas.has(parcelaId))
        .map(({ nombre }) => nombre)
        .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
      const cuenta = tieneRenta(contrato) && contrato.estado === 'vigente' && contratoVigenteEn(contrato, fecha);
      if (!cuenta || parcelaNombres.length === 0 || parcelaIds.some((id) => suyas.has(id))) return [];
      return [{ contratoId: contrato.id, numero: contrato.numero, parcelaNombres }];
    });
  }
}
