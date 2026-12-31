import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { SalidaCorregible } from '../../dominio/correccion-de-salida.js';
import type { EntradaParaSobrante } from '../../dominio/costeo/ultima-entrada.js';
import type { AjusteDto, FiltrosDeAjustes } from '../dto/ajuste.dto.js';

/** Las reglas de la empresa para los ajustes (`inventarios.ajustes.*`, §10.4). */
export interface PoliticaDeAjuste {
  requiereAprobacion: boolean;
  aprobarLoPropio: boolean;
  destinoDelSobrante: string;
  /** Quien pregunta puede aprobar las pérdidas de producción que anotó. */
  aprobarSusPerdidas?: boolean;
}

export interface LectorDePoliticaDeAjustes {
  paraEmpresa(operador: Operador): Promise<PoliticaDeAjuste>;
}

/** Los datos fiscales de la empresa que decide el IVA (§6.8). Vive en el Libro de compras. */
export interface DatosFiscalesParaIva {
  /** El régimen de IVA vigente en esa fecha; nulo si la empresa no tiene datos fiscales. */
  regimenDeIvaEn(fecha: string): Promise<string | null>;
}

/** Lecturas para pantallas, siempre unidas a su ajuste (la seguridad por bodega los protege). */
export interface ConsultasDeAjustes {
  listar(filtros: FiltrosDeAjustes): Promise<AjusteDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega. */
  obtener(id: string): Promise<AjusteDto>;
}

/** Lo que el kardex sabe de las salidas que se corrigen y de las entradas que sirven de costo al sobrante. */
export interface ConsultasDeCorrecciones {
  /** La salida que un `error_de_registro` corrige, con lo ya corregido; nula si no existe o no es una salida. */
  salida(movimientoId: string): Promise<SalidaCorregible | null>;
  /** Si algún error de registro vigente corrige alguna salida del documento. */
  documentoConCorrecciones(documentoId: string): Promise<boolean>;
  /** Las entradas vigentes del artículo con su origen y lo que les repartieron los costos adicionales (V-5). */
  entradasDelArticulo(articuloId: string): Promise<EntradaParaSobrante[]>;
}
