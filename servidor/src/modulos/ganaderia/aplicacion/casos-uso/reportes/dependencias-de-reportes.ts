import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CabezasDelHato } from '../../puertos/cabezas-del-hato.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasAnimales } from '../../puertos/consultas-animales.js';
import type { ConsultasAplicaciones } from '../../puertos/consultas-aplicaciones.js';
import type {
  ConsultasDeDiagnosticos,
  ConsultasDePartos,
  ConsultasDeServicios,
} from '../../puertos/consultas-de-reproduccion.js';
import type {
  ConsultasBajas,
  ConsultasCompras,
  ConsultasVentas,
  DocumentosDeRespaldo,
} from '../../puertos/consultas-de-salidas.js';
import type { ConsultasDeReportes } from '../../puertos/consultas-de-reportes.js';
import type { ConsultasLotes } from '../../puertos/consultas-lotes.js';
import type { ConsultasPesajes } from '../../puertos/consultas-pesajes.js';
import type { ConsultasPotreros } from '../../puertos/consultas-potreros.js';
import type { ConsultasTraslados } from '../../puertos/consultas-traslados.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { PesosRecientes } from '../../puertos/pesos-recientes.js';
import type { LocalidadesVisibles, LocalidadVisible } from '../../puertos/referencias-de-establecimientos.js';
import type { RegimenDeLaEmpresa } from '../../puertos/referencias-de-leche.js';

/** Lo que usan los reportes de Ganadería (§13): solo leen, y cada uno toma de aquí lo que necesita. */
export interface DependenciasDeReportes {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  hato: CabezasDelHato;
  localidades: LocalidadesVisibles;
  consultas: ConsultasDeReportes;
  aplicaciones: ConsultasAplicaciones;
  compras: ConsultasCompras;
  ventas: ConsultasVentas;
  bajas: ConsultasBajas;
  traslados: ConsultasTraslados;
  potreros: ConsultasPotreros;
  lotes: ConsultasLotes;
  pesos: PesosRecientes;
  configuracion: ConfiguracionDeGanaderia;
  regimen: RegimenDeLaEmpresa;
  animales: ConsultasAnimales;
  pesajes: ConsultasPesajes;
  servicios: ConsultasDeServicios;
  diagnosticos: ConsultasDeDiagnosticos;
  partos: ConsultasDePartos;
  documentos: DocumentosDeRespaldo;
  permisos: PermisosDelOperador;
}

/**
 * Las fincas que el reporte recorre: las que el operador ve o, si pide una, solo esa.
 * @throws RecursoNoEncontrado si la finca pedida no existe o el operador no la ve (el mismo error en los dos casos).
 */
export async function fincasDelReporte(
  { localidades }: Pick<DependenciasDeReportes, 'localidades'>,
  localidadId?: string,
): Promise<Map<string, LocalidadVisible>> {
  const visibles = await localidades.listar();
  const elegidas = localidadId ? visibles.filter((finca) => finca.id === localidadId) : visibles;
  if (localidadId && elegidas.length === 0) throw new RecursoNoEncontrado('La finca');
  return new Map(elegidas.map((finca) => [finca.id, finca]));
}

/** Quien pide el reporte y su filtro: lo que todo caso de uso de reportes recibe. */
export interface ReporteDeGanaderia<Filtro, Resultado> {
  ejecutar(operador: Operador, filtro: Filtro): Promise<Resultado>;
}
