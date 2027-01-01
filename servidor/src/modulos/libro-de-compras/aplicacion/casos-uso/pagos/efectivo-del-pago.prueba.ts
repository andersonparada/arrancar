import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import type { PagoDeDocumento } from '../../../dominio/pago-de-documento.js';
import type { DineroGuardadoDeVentas } from '../../puertos/puertos-del-dinero-guardado.js';
import { EfectivoDelPago } from './efectivo-del-pago.js';

class SinSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'efectivo_guardado_insuficiente';
}

const operador = {} as Operador;
const datos = { forma: 'efectivo' as const, origenDelEfectivo: null } as never;
const pago = { id: 'p', sentido: 'devolucion', monto: 33_600 } as PagoDeDocumento;

function efectivo({ ventas = true, puede = true } = {}) {
  const rechaza = async () => {
    throw new SinSaldo('No alcanza');
  };
  return new EfectivoDelPago({
    dinero: {
      estadoDe: async () => ({ llevaDineroGuardado: true, conCajasDeTurno: false, antesDelPrimerConteo: false }),
      anularEntrada: rechaza,
    } as unknown as DineroGuardadoDeVentas,
    permisos: { tiene: async () => puede },
    modulosDelPago: { activos: async () => ({ bancos: false, ventas, cuentasPorPagar: false }) },
    empresa: { fechaDeInicio: async () => null },
    contabilidad: { fecha: async () => null },
  });
}

describe('el efectivo de un pago', () => {
  const planear = { sentido: 'pago' as const, datos, fecha: '2027-01-11' };

  it('sin el permiso de sacar dinero guardado no se anota', async () => {
    await expect(efectivo({ puede: false }).planear(operador, planear)).rejects.toMatchObject({
      codigo: 'sin_permiso_de_sacar_el_guardado',
    });
  });

  it('con Ventas y cobros apagado no se quita lo que movió el dinero guardado', async () => {
    await expect(efectivo({ ventas: false }).deshacer(operador, { pago, motivo: 'Mal' })).rejects.toMatchObject({
      codigo: 'dinero_guardado_no_disponible',
    });
  });

  it('una devolución cuyo dinero ya salió no se quita', async () => {
    await expect(efectivo().deshacer(operador, { pago, motivo: 'Mal' })).rejects.toMatchObject({
      codigo: 'devolucion_ya_gastada',
    });
  });
});
