import type { ActivosFijosDeInventarios } from '../../puertos/activos-fijos-de-inventarios.js';
import type { PoliticaContableDeInventarios } from '../../puertos/politica-contable-de-inventarios.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { AlmacenDelKardex } from '../../puertos/almacen-del-kardex.js';
import type { LectorDelMetodoInicial, MesesCerrados } from '../../puertos/entorno-del-kardex.js';
import type { RepositorioDeMetodos } from '../../puertos/repositorio-de-metodos.js';

/** Lo que usan los casos de uso de la política de costeo. */
export interface DependenciasDeMetodo {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  metodos: RepositorioDeMetodos;
  metodoInicial: LectorDelMetodoInicial;
}

/** Lo que además necesita el cambio de método: recalcular el kardex, revisar los cierres y publicar. */
export interface DependenciasDeCambioDeMetodo extends DependenciasDeMetodo {
  almacen: AlmacenDelKardex;
  cierres: MesesCerrados;
  publicadorEventos: PublicadorEventos;
  activosFijos: ActivosFijosDeInventarios;
  politicaContable: PoliticaContableDeInventarios;
}
