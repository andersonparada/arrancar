import type { Readable } from 'node:stream';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { OrdenesEntreModulos } from '../../../core/contratos/mediador.contratos.js';
import '../../../core/contratos/inventarios-correcciones.contratos.js';

type Datos<K extends keyof OrdenesEntreModulos> = OrdenesEntreModulos[K]['datos'];
type Respuesta<K extends keyof OrdenesEntreModulos> = OrdenesEntreModulos[K]['respuesta'];

export type ConteosRevisados = Respuesta<'inventarios.revisar_articulos_ya_contados'>;

/** Lo que una corrección le pide a Inventarios, en la transacción de la corrección. */
export interface InventarioParaCorrecciones {
  /** @throws ArticuloYaContado */
  revisarConteos(
    operador: Operador,
    datos: Datos<'inventarios.revisar_articulos_ya_contados'>,
  ): Promise<ConteosRevisados>;
  corregir(
    operador: Operador,
    datos: Datos<'inventarios.corregir_entrada_de_produccion'>,
  ): Promise<Respuesta<'inventarios.corregir_entrada_de_produccion'>>;
}

export interface PoliticaDeCorrecciones {
  boletaObligatoria(contexto: ContextoEmpresa): Promise<boolean>;
  laEmpresaDejaAprobarLoPropio(contexto: ContextoEmpresa): Promise<boolean>;
  /** Si es el dueño vigente que puede actuar solo y además puede aprobar correcciones. */
  esElDueno(contexto: ContextoEmpresa): Promise<boolean>;
}

export interface BoletaAbierta {
  tipoMime: string;
  tamanoBytes: number;
  contenido: Readable;
}
