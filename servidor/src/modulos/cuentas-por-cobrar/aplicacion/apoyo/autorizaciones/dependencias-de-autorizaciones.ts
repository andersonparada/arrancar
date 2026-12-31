import type { AnulacionDirectaDeVenta } from '../../puertos/puertos-de-anulacion-directa.js';
import type { EntornoDelCobro } from '../../puertos/puertos-de-cobros.js';
import type { RepositorioDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { RepositorioDeVentas } from '../../puertos/puertos-de-ventas.js';
import type { DuenosDeEmpresas } from '../../../../core/autorizacion/aplicacion/puertos/duenos-de-empresas.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { VerificadorDeCredencial } from '../../../../core/identidad/aplicacion/puertos/verificador-de-credencial.js';
import type { AutorizacionesDeCaja, ConsultasDeAutorizantes } from '../../puertos/puertos-de-autorizaciones.js';
import type { ConsultasDeAccesosACajas, ConsultasDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { PreparadorDeLaDevolucion } from '../devoluciones-de-venta/preparador.js';
import type { PreparadorDeDevoluciones } from '../devoluciones/preparador-de-devolucion.js';
import type { PreparadorDeVencidos } from '../vencidos/preparador-de-vencidos.js';
import type { PiezasDeCorreccion } from '../depositos-de-efectivo/preparar-correccion.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que usa el caso de uso de pedir la autorización de una segunda persona. */
export interface DependenciasDeAutorizaciones {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: Reloj;
  verificador: VerificadorDeCredencial;
  cajas: ConsultasDeCajas;
  accesos: ConsultasDeAccesosACajas;
  autorizantes: ConsultasDeAutorizantes;
  autorizaciones: AutorizacionesDeCaja;
  permisosDeUsuario: PermisosDeUsuario;
  vencidos: PreparadorDeVencidos;
  devoluciones: PreparadorDeDevoluciones;
  devolucionesDeVenta: Pick<PreparadorDeLaDevolucion, 'preparar'>;
  ventasPorRebajar: Pick<RepositorioDeDevolucionesDeVenta, 'leerVenta'>;
  duenos: DuenosDeEmpresas;
  ventas: Pick<RepositorioDeVentas, 'bloquearParaAnular' | 'pagosPorAnular'>;
  anulacionDirecta: Pick<AnulacionDirectaDeVenta, 'quienesVendieronOCobraron'>;
  entorno: Pick<EntornoDelCobro, 'bancosActivo'>;
  depositos: PiezasDeCorreccion['depositos'];
  dinero: PiezasDeCorreccion['dinero'];
  cierres: PiezasDeCorreccion['cierres'];
}

/** El recurso con que se audita cada autorización, concedida o rechazada. */
export const RECURSO_DE_AUTORIZACIONES = 'cuentas-por-cobrar.autorizaciones';
