import type { Auditoria } from '../../../core/compartido/aplicacion/auditoria.js';
import type { PeriodosContables } from '../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Correlativos } from '../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { GuardiaDeCierres } from './guardia-de-cierres.js';
import type { ActivosFijosDeInventarios } from '../puertos/activos-fijos-de-inventarios.js';
import type { AlmacenDelKardex } from '../puertos/almacen-del-kardex.js';
import type { CatalogosDelKardex } from '../puertos/catalogos-del-kardex.js';
import type { ConsultasDelKardex } from '../puertos/consultas-del-kardex.js';
import type {
  BodegasEnConteo,
  LibroDeComprasActivo,
  PoliticasDeObra,
  CargaInicial,
  LectorDelMetodoInicial,
  MesesCerrados,
} from '../puertos/entorno-del-kardex.js';
import type { ExistenciasPorBodega } from '../puertos/existencias-por-bodega.js';
import type { PoliticaContableDeInventarios } from '../puertos/politica-contable-de-inventarios.js';
import type { RepositorioDeDocumentos } from '../puertos/repositorio-de-documentos.js';
import type { RepositorioDeMetodos } from '../puertos/repositorio-de-metodos.js';

/** Lo que usan los casos de uso que mueven el kardex y los que lo consultan. */
export interface DependenciasDelKardex {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  correlativos: Correlativos;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  almacen: AlmacenDelKardex;
  documentos: RepositorioDeDocumentos;
  existencias: ExistenciasPorBodega;
  metodos: RepositorioDeMetodos;
  catalogos: CatalogosDelKardex;
  consultas: ConsultasDelKardex;
  cargaInicial: CargaInicial;
  cierres: MesesCerrados;
  /** Si Contabilidad cerró el mes (por el mediador; sin ella, abierto). */
  periodosContables: PeriodosContables;
  /** Una bodega en inventario físico con bloqueo no admite movimientos. */
  conteoEnCurso: BodegasEnConteo;
  metodoInicial: LectorDelMetodoInicial;
  libroDeCompras: LibroDeComprasActivo;
  /** La configuración de la salida a obra (U-6). */
  politicasDeObra: PoliticasDeObra;
  /** Activos fijos, por el mediador: destinos de obra y mantenimiento, costo a la obra y aviso del umbral (INV-AF, AFI-9). */
  activosFijos: ActivosFijosDeInventarios;
  /** Lo que Contabilidad decidió sobre el costo ya salido; va congelado en los eventos de costo. */
  politicaContable: PoliticaContableDeInventarios;
  /** Solo en las órdenes sobre lo recibido sin factura: nada de un mes cerrado puede cambiar. */
  guardiaDeCierres?: GuardiaDeCierres;
}
