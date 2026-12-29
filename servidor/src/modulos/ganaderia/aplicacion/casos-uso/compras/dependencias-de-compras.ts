import type { RepositorioRegistrosDiarios } from '../../puertos/repositorio-registros-diarios.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Compra } from '../../../dominio/compra.js';
import type { ConsultasCompras, DocumentosDeRespaldo } from '../../puertos/consultas-de-salidas.js';
import type { ConsultasPesajes } from '../../puertos/consultas-pesajes.js';
import type { LineasDeCompras } from '../../puertos/lineas-de-compras.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { InicioContableDeGanaderia } from '../../puertos/inicio-contable.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { RepositorioCompras } from '../../puertos/repositorio-de-salidas.js';
import type { DarDeAltaAnimal } from '../animales/dar-de-alta-animal.js';
import type { DependenciasDeAnimales } from '../animales/dependencias-de-animales.js';

/** La clave del consecutivo de las compras de ganado de cada empresa. */
export const CORRELATIVO_DE_COMPRAS = 'ganaderia.compras';

/**
 * Lo que usan los casos de uso de las compras de ganado. Los animales que entran por la compra se dan de alta con el
 * mismo caso de uso de los animales (`altas`), así que la compra comparte con ellos el reloj, la auditoría, los
 * eventos, el cierre y las referencias (`hato`).
 */
export interface DependenciasDeCompras {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioCompras;
  consultas: ConsultasCompras;
  lineas: LineasDeCompras;
  documentos: DocumentosDeRespaldo;
  /** Desde cuándo lleva la empresa su contabilidad, para no pedir lo que va en la apertura. */
  inicioContable: InicioContableDeGanaderia;
  permisos: PermisosDelOperador;
  correlativos: Correlativos;
  hato: DependenciasDeAnimales;
  /** Los lotes y su libro, para las compras de cabezas. */
  lotes: RepositorioLotes;
  movimientos: RepositorioMovimientosDeLote;
  /** Los pesajes de los animales de la compra, que se borran con ellos y se auditan uno por uno. */
  pesajes: Pick<ConsultasPesajes, 'delAnimal'>;
  altas: Pick<DarDeAltaAnimal, 'registrar'>;
  /** Los huevos anotados: no dejan anular la compra de las aves que los pusieron. */
  registros?: Pick<RepositorioRegistrosDiarios, 'delLote'>;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function compraExistente(repositorio: RepositorioCompras, id: string): Promise<Compra> {
  const compra = await repositorio.buscar(Identificador.desde(id));
  if (!compra) throw new RecursoNoEncontrado('La compra');
  return compra;
}
