import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DeshacedorDeActualizaciones } from '../costos/deshacer-actualizacion.js';
import type { RegistrarDiferenciasDeCosto } from '../costos/registrar-diferencias.js';
import type { FechasAbiertas } from '../../puertos/fechas-abiertas.js';
import type { PreguntaDeCostos } from '../../puertos/pregunta-de-costos.js';
import type { RepositorioDeCostos } from '../../puertos/repositorio-de-costos.js';
import type { ConsultasDeOrdenes } from '../../puertos/consultas-de-ordenes.js';
import type { ConsultasDeRecetas } from '../../puertos/consultas-de-recetas.js';
import type { InventarioParaOrdenes } from '../../puertos/inventario-para-ordenes.js';
import type { MercadoDelLote } from '../../puertos/mercado-del-lote.js';
import type { LectorDePoliticaDeProduccion } from '../../puertos/politica-de-produccion.js';
import type { RepositorioDeOrdenes } from '../../puertos/repositorio-de-ordenes.js';

import type { InventarioParaCorrecciones } from '../../puertos/entorno-de-correcciones.js';
import type { RepositorioDeCorrecciones } from '../../puertos/repositorio-de-correcciones.js';
import type { DeshacedorDeCorrecciones } from '../correcciones/deshacer-correccion.js';

export const RECURSO_DE_ORDENES = 'produccion.ordenes';
export const CORRELATIVO_DE_ORDENES = 'produccion.ordenes';

export interface DependenciasDeOrdenes {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorDeEventos: PublicadorEventos;
  repositorio: RepositorioDeOrdenes;
  consultas: ConsultasDeOrdenes;
  recetas: ConsultasDeRecetas;
  inventario: InventarioParaOrdenes;
  politica: LectorDePoliticaDeProduccion;
  mercado: MercadoDelLote;
  costos: RepositorioDeCostos;
  fechas: FechasAbiertas;
  diferencias: RegistrarDiferenciasDeCosto;
  deshacedor: DeshacedorDeActualizaciones;
  pregunta: Pick<PreguntaDeCostos, 'llevaContabilidad'>;
  correcciones: Pick<RepositorioDeCorrecciones, 'lote' | 'cambiosVigentesDelLote' | 'listar'>;
  deCorrecciones: Pick<InventarioParaCorrecciones, 'revisarConteos'>;
  deshacedorDeCorrecciones: DeshacedorDeCorrecciones;
}
