import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { RepositorioDeAjustes, TopeDeAjustes } from '../../puertos/puertos-de-ajustes.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';

/** El recurso con que se auditan los ajustes de saldo. */
export const RECURSO_DE_AJUSTES = 'cuentas-por-cobrar.ajustes';

export interface DependenciasDeAjustes {
  guardia: GuardiaDeFunciones;
  ajustes: RepositorioDeAjustes;
  tope: TopeDeAjustes;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  cargaInicial: CargaInicial;
  cabida: CabidaDeMovimientos;
}

/** Lo que las diferencias menores vigentes ya le bajaron a un documento, en centavos. */
export async function ajustadoDe(ajustes: RepositorioDeAjustes, documentoId: string): Promise<number> {
  const delDocumento = await ajustes.delDocumento(documentoId);
  return delDocumento
    .filter(({ estado, causa }) => estado === 'vigente' && causa === 'diferencia_menor')
    .reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
}
