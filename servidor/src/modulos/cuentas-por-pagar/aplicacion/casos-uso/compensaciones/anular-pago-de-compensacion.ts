import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { numeroDeContrasena } from '../../../dominio/contrasena.js';
import { PagoQueNoEsDeCompensacion } from '../../../dominio/errores-de-compensacion.js';
import type { PagoConLineas } from '../../../dominio/pago-con-lineas.js';
import type { ContrasenaConDocumentos } from '../../puertos/puertos-de-contrasenas.js';
import { pagoVigenteBloqueado } from '../pagos/anular-pago.js';
import { AnuladorDelPago } from '../pagos/anulador-del-pago.js';
import type { DependenciasDeAnularElPago } from './dependencias-de-compensacion.js';

export interface PeticionParaAnularElPago {
  pagoId: string;
  contrasenaCreadaId: string | null;
  motivo: string;
}

/**
 * Por qué no se puede anular sola la contraseña que creó la compensación; `null` si sigue como nació: con los mismos
 * documentos, sin imprimir y sin pagos vigentes. Si no, se deja: sacaría documentos de un papel ya entregado.
 */
function porqueSeDeja({ contrasena, documentos, pagos }: ContrasenaConDocumentos, pago: PagoConLineas): string | null {
  const nacidos = pago.lineas.filter(({ contrasenaId }) => contrasenaId === contrasena.id);
  const actuales = new Set(documentos.map(({ documento }) => documento.id));
  const iguales = actuales.size === nacidos.length && nacidos.every(({ cargoId }) => actuales.has(cargoId));
  if (!iguales) return 'sus documentos cambiaron';
  if (contrasena.impresaEn !== null) return 'ya se imprimió';
  return pagos.some(({ estado }) => estado === 'vigente') ? 'tiene otros pagos' : null;
}

/**
 * Anula la mitad por pagar de una compensación (dentro de la transacción de quien la anula): el pago queda anulado con su
 * rastro, los cargos vuelven a deber, la retención descontada queda libre y la contraseña que se creó para él se anula si
 * sigue como nació. No publica eventos de pago.
 */
export class AnularPagoDeCompensacion {
  private readonly anulador: AnuladorDelPago;

  constructor(private readonly dependencias: DependenciasDeAnularElPago) {
    this.anulador = new AnuladorDelPago(dependencias);
  }

  /** @throws RecursoNoEncontrado, PagoYaAnulado, PagoQueNoEsDeCompensacion */
  ejecutar(operador: Operador, pedido: PeticionParaAnularElPago): Promise<{ avisos: string[] }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await pagoVigenteBloqueado(this.dependencias, pedido.pagoId);
      if (pago.forma !== 'compensacion') throw new PagoQueNoEsDeCompensacion();
      const enBancos = { enBancos: null, fechaDelInverso: null };
      await this.anulador.anular(operador, pago, { motivo: pedido.motivo, ...enBancos });
      return { avisos: await this.anularLaContrasena(operador, pedido) };
    });
  }

  private async anularLaContrasena(
    operador: Operador,
    { pagoId, contrasenaCreadaId: id, motivo }: PeticionParaAnularElPago,
  ): Promise<string[]> {
    if (id === null) return [];
    const { contrasenas, consultasDeContrasenas, pagos, anularContrasena } = this.dependencias;
    await contrasenas.bloquear(id);
    const detalle = await consultasDeContrasenas.detalle(id);
    if (!detalle || detalle.contrasena.estado === 'anulada') return [];
    const porque = porqueSeDeja(detalle, (await pagos.buscar(pagoId))!);
    if (porque === null) {
      await anularContrasena.ejecutar(operador, { id, motivo });
      return [];
    }
    const { numero, anioDeNumero } = detalle.contrasena;
    const cual = numeroDeContrasena(numero, anioDeNumero);
    return [`La contraseña ${cual} sigue vigente porque ${porque}: revísela en Cuentas por pagar.`];
  }
}
