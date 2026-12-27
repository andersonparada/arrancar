import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ConfiguracionDeControles } from '../aplicacion/puertos/puertos-de-controles.js';
import type { ControlesDeVentas } from '../dominio/controles-de-ventas.js';

/** Controles de la empresa fijos para la prueba. */
export class ControlesEnMemoria implements ConfiguracionDeControles {
  controles: ControlesDeVentas = {
    topeDeDescuentoSinPermiso: 10,
    topeMaximoDeDescuento: 50,
    topeDeGasto: '0.00',
    topeDeCobroDirecto: '0.00',
    minutosDeBloqueo: 5,
    sinExistencia: 'descarga_pendiente',
    loteVencido: 'bloquear',
    alExcederElLimiteDeCredito: 'pedir_permiso',
    arqueoCiego: 'segun_usuarios',
    toleranciaDeCierre: '0.00',
    montoDeDevolucionSinAutorizacion: '0.00',
    diasParaAceptarDevoluciones: null,
  };

  async de(_operador: Pick<Operador, 'cuentaId' | 'empresaId'>): Promise<ControlesDeVentas> {
    return this.controles;
  }

  async guardar(_operador: Operador, controles: ControlesDeVentas): Promise<void> {
    this.controles = controles;
  }
}
