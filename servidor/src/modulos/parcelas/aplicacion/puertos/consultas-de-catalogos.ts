import type { OpcionDeCatalogoDto, ParcelaParaElegirDto } from '../dto/catalogos.dto.js';

/** Lecturas de Empresas que Parcelas ofrece a sus pantallas; corren dentro de la unidad de trabajo. */
export interface ConsultasDeCatalogos {
  /** Localidades activas que el operador ve, por nombre. */
  localidades(): Promise<OpcionDeCatalogoDto[]>;
  /** Inmuebles activos de la empresa, por nombre. */
  inmuebles(): Promise<OpcionDeCatalogoDto[]>;
  /** Terceros activos de la cuenta, por nombre: la contraparte de un contrato. */
  contrapartes(): Promise<OpcionDeCatalogoDto[]>;
  /** Parcelas activas que el operador ve, por localidad y código: las que un contrato puede cubrir. */
  parcelasActivas(): Promise<ParcelaParaElegirDto[]>;
}
