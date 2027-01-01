import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConsultasDeOrdenes } from '../../puertos/consultas-de-ordenes.js';
import type { InventarioParaCorrecciones, PoliticaDeCorrecciones } from '../../puertos/entorno-de-correcciones.js';
import type { FechasAbiertas } from '../../puertos/fechas-abiertas.js';
import type { InventarioParaOrdenes } from '../../puertos/inventario-para-ordenes.js';
import type { RepositorioDeCorrecciones } from '../../puertos/repositorio-de-correcciones.js';
import type { RegistrarDiferenciasDeCosto } from '../costos/registrar-diferencias.js';

export const RECURSO_DE_CORRECCIONES = 'produccion.correcciones-de-peso';

export interface DependenciasDeCorrecciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorDeEventos: PublicadorEventos;
  documentos: DocumentosProtegidos;
  correcciones: RepositorioDeCorrecciones;
  ordenes: ConsultasDeOrdenes;
  inventario: InventarioParaOrdenes;
  deCorrecciones: InventarioParaCorrecciones;
  politica: PoliticaDeCorrecciones;
  fechas: FechasAbiertas;
  diferencias: RegistrarDiferenciasDeCosto;
}
