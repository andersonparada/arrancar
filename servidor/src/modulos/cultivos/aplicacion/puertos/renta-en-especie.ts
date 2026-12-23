import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../core/contratos/parcelas.contratos.js';
import type { CosechaDelDia } from '../../dominio/cosechas-por-contrato.js';
import type { RenglonCosechado } from '../../dominio/lo-cosechado.js';
import type { PoliticaDeRenta } from '../../dominio/politica-de-renta.js';
import type { AvisoDeRentaEnEspecie } from '../../dominio/aviso-de-renta-en-especie.js';
import type { NombresDeUnidades, RentaVigenteDeContrato } from '../../dominio/reglas-de-cambio-de-contrato.js';

/** Lo que Cultivos pregunta a Parcelas (por el mediador, en la transacción de quien pregunta). */
export interface ContratosDeRenta {
  /**
   * Con `parcelaIds`, dice en qué días el contrato manda en cada una (`cubiertas`).
   * @throws RecursoNoEncontrado si el contrato no existe o el operador no lo ve.
   */
  obtener(operador: Operador, contratoId: string, parcelaIds?: string[]): Promise<ContratoDeRenta>;
  /** Los contratos con renta vigentes en la fecha sobre divisiones de esas parcelas que no están entre ellas. */
  deDivisiones(operador: Operador, entrada: { parcelaIds: string[]; fecha: string }): Promise<ContratoDeDivision[]>;
  /**
   * Los contratos recibidos con renta en especie, vigentes en la fecha, sobre alguna de esas parcelas; con `hasta`, los
   * que rigieron algún día entre `fecha` y `hasta`, aunque ya hayan vencido o terminado.
   */
  enEspecieDeParcelas(
    operador: Operador,
    entrada: { parcelaIds: string[]; fecha: string; hasta?: string },
  ): Promise<ContratoDeRenta[]>;
}

export interface ContratoDeDivision {
  contratoId: string;
  numero: number;
  parcelaId: string;
  parcelaNombre: string;
}

/** Cómo la empresa quiere la renta en especie: sus seis variables de configuración, a nivel de empresa. */
export interface ConfiguracionDeRenta {
  politica(operador: Operador): Promise<PoliticaDeRenta>;
}

/** Los avisos de R-11 de los costos de un ciclo: la renta en especie que todavía no entra al costo. */
export interface AvisosDeRentaDelCiclo {
  deCiclo(operador: Operador, cicloId: string): Promise<AvisoDeRentaEnEspecie[]>;
}

/** Las rentas devengadas de un contrato, leídas sin la RLS de localidad: quien edita el contrato puede no ver el ciclo (S-1). */
export interface RentasDeContrato {
  vigentesDe(contratoId: string): Promise<RentaVigenteDeContrato[]>;
  /** El nombre y el símbolo de esas unidades de Inventarios, para compararlas con un texto. */
  nombresDeUnidades(ids: readonly string[]): Promise<NombresDeUnidades>;
}

/** Lo cosechado de un ciclo, leído sin el alcance de bodegas: el tope de la renta en porcentaje no depende de lo que el usuario ve. */
export interface CosechadoParaRenta {
  /** Si el ciclo tiene alguna cosecha vigente, aunque su costo sea cero. */
  hayCosechas(cicloId: string): Promise<boolean>;
  /** Lo cosechado y vigente del artículo en el ciclo (unidad base, cuatro decimales); nulo si el ciclo no tiene cosechas. */
  delArticulo(entrada: { cicloId: string; articuloId: string }): Promise<string | null>;
  /** Lo cosechado y vigente del artículo en el ciclo, día por día (cuatro decimales), del más antiguo al más reciente. */
  porFecha(entrada: { cicloId: string; articuloId: string }): Promise<CosechaDelDia[]>;
  /**
   * Los renglones de todas las cosechas vigentes del ciclo (de cualquier valuación, también las recibidas tras el
   * cierre), sumados por artículo, día y papel.
   */
  delCiclo(cicloId: string): Promise<RenglonCosechado[]>;
}

/** Un devengo de renta en especie vigente de un contrato en un ciclo. */
export interface DevengoDeRenta {
  asignacionId: string;
  /** Primer día del mes devengado. */
  mes: string;
  /** Cantidad en la unidad base, cuatro decimales. */
  cantidad: string;
  montoCentavos: number;
  /** Valor de mercado de una unidad, hasta seis decimales. */
  valorUnitario: string;
  articuloId: string;
  rubroId: string;
}

/** Un producto del cultivo, como lo necesita la renta al cerrar. */
export interface ProductoDelCultivo {
  articuloId: string;
  papel: string;
  destinoId: string | null;
  precioDeReferencia: string | null;
}

/** Lo devengado de renta en especie en un ciclo y lo que el cierre necesita para ajustarlo. */
export interface RentasDelCiclo {
  /**
   * El candado de las rentas del contrato, el mismo del devengo a mano y del aviso de cambio de contrato; dura hasta que
   * termine la transacción.
   */
  bloquearRentasDelContrato(contratoId: string): Promise<void>;
  /** Los contratos con algún devengo vigente en el ciclo. */
  contratosConDevengos(cicloId: string): Promise<string[]>;
  /** Los devengos vigentes del contrato en el ciclo, del más antiguo al más reciente. */
  devengosDelContrato(entrada: { cicloId: string; contratoId: string }): Promise<DevengoDeRenta[]>;
  /** Los productos del cultivo, con su papel, su destino y su precio de referencia. */
  productosDelCultivo(cultivoId: string): Promise<ProductoDelCultivo[]>;
  /** El artículo de la última renta entregada del contrato (devengos y ajustes de cierres vigentes); nulo si no hay. */
  ultimoArticuloDelContrato(contratoId: string): Promise<string | null>;
  /** El rubro «Arrendamiento» activo de la empresa; nulo si no existe. */
  rubroDeArrendamiento(): Promise<string | null>;
  /** El nombre y la unidad base de un artículo, para rotular lo que se revierte o se devenga. */
  descripcionDeArticulo(articuloId: string): Promise<{ nombre: string; unidad: string }>;
}
