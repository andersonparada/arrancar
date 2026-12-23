import type { ContratoQueQuedara } from '../../../core/contratos/parcelas.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { UmbralesDeInscripcion } from '../../dominio/aviso-de-inscripcion.js';
import type { FactoresDeSuperficie } from '../../dominio/superficie.js';

/** La unidad en que la empresa lee las superficies. */
export type UnidadDeLaEmpresa = 'manzana' | 'hectarea' | 'cuerda' | 'm2';

export type PedirArticuloEnContratos = 'opcional' | 'obligatorio' | 'no_pedir';

/** Lo que Parcelas lee de su configuración (empresa e instalación). */
export interface ConfiguracionDeParcelas {
  factores(operador: Operador): Promise<FactoresDeSuperficie>;
  /** Cuántos niveles de parcelas se permiten bajo una localidad. */
  nivelesMaximos(operador: Operador): Promise<number>;
  /** Las varas por lado de la cuerda que usa la empresa. */
  varasPorLadoDeCuerda(operador: Operador): Promise<number>;
  unidadParaMostrar(operador: Operador): Promise<UnidadDeLaEmpresa>;
  /** Los meses de plazo y de renta anticipada a partir de los cuales un contrato debe inscribirse. */
  umbralesDeInscripcion(operador: Operador): Promise<UmbralesDeInscripcion>;
  /** Si los contratos con renta en especie piden el artículo y la unidad de Inventarios. */
  pedirArticuloEnContratos(operador: Operador): Promise<PedirArticuloEnContratos>;
}

/** Cuando se va a inactivar o eliminar una parcela. */
export interface AvisoDeBajaDeParcela {
  parcelaId: string;
  /** La fecha a partir de la cual deja de estar activa. */
  fecha: string;
}

/** Un período de uso se va a cerrar (o eliminar): `hasta` es su último día. */
export interface AvisoDeCierreDeUso {
  parcelaId: string;
  usoId: string;
  uso: string;
  hasta: string;
}

/** La superficie útil de la parcela baja a esa cifra desde `desde`. */
export interface AvisoDeSuperficieUtil {
  parcelaId: string;
  desde: string;
  superficieUtilM2: string;
}

/** Un contrato vigente se va a anular, terminar o editar; `quedara` es nulo al anular. */
export interface AvisoDeContratoPorCambiar {
  contratoId: string;
  cambio: 'anular' | 'terminar' | 'editar';
  quedara: ContratoQueQuedara | null;
}

/**
 * Los módulos de rubro (Ganadería, Cultivos) rechazan la baja si la parcela tiene una ocupación o un ciclo abierto: su
 * error deshace la operación. Sin escucha, se da la baja. Lo mismo vale para cerrar un uso y para bajar la superficie
 * útil: sin escucha, se acepta.
 */
export interface AvisosDeParcela {
  porInactivar(operador: Operador, aviso: AvisoDeBajaDeParcela): Promise<void>;
  porEliminar(operador: Operador, aviso: { parcelaId: string }): Promise<void>;
  porCerrarUso(operador: Operador, aviso: AvisoDeCierreDeUso): Promise<void>;
  superficiePorCambiar(operador: Operador, aviso: AvisoDeSuperficieUtil): Promise<void>;
  /** Cultivos rechaza el cambio de un contrato si dejaría sin sustento la renta en especie que devengó. */
  contratoPorCambiar(operador: Operador, aviso: AvisoDeContratoPorCambiar): Promise<void>;
}
