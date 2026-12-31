import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { SolicitudResuelta } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { VentaPorRegistrarCertificada } from '../../puertos/puertos-de-venta-certificada.js';
import {
  RegistrarVentaCertificada,
  type DependenciasDeRegistrarVentaCertificada,
} from './registrar-venta-certificada.js';

const PENDIENTE: VentaPorRegistrarCertificada = {
  estadoFiscal: 'por_certificar',
  fecha: '2026-12-29',
  cajaId: 'caja',
  esDirecta: false,
  pagos: [],
};

/** Solo lo que el caso de uso toca antes de escribir: lo demás fallaría si lo usara. */
function armar(venta: VentaPorRegistrarCertificada | null) {
  const rechazadas: string[] = [];
  let acuses = 0;
  const guardia = { ejecutar: (_c: unknown, _r: unknown, trabajo: () => Promise<void>) => trabajo() };
  const caso = new RegistrarVentaCertificada({
    guardia: guardia as unknown as GuardiaDeFunciones,
    sustituciones: { tomarParaSustituir: async () => null },
    ventas: {
      tomar: async () => venta,
      certificar: async () => undefined,
      rechazar: async (id: string) => void rechazadas.push(id),
    },
  } as unknown as DependenciasDeRegistrarVentaCertificada);
  const aviso = (cambios: Partial<SolicitudResuelta> = {}) =>
    ({
      recurso: 'cuentas-por-cobrar.ventas',
      documentoId: 'venta',
      operacion: 'emitir',
      resultado: 'rechazada',
      acusarRecibo: () => (acuses += 1),
      ...cambios,
    }) as SolicitudResuelta;
  const avisar = (cambios?: Partial<SolicitudResuelta>) => caso.ejecutar(operadorDePrueba(), aviso(cambios));
  return { avisar, rechazadas, acuses: () => acuses };
}

describe('registrar la respuesta del certificador en una venta', () => {
  it('rechazada: la venta pendiente queda rechazada y se acusa recibo', async () => {
    const e = armar(PENDIENTE);

    await e.avisar();

    expect(e.rechazadas).toEqual(['venta']);
    expect(e.acuses()).toBe(1);
  });

  it('una venta ya registrada solo acusa recibo: repetir el aviso no duplica', async () => {
    const e = armar({ ...PENDIENTE, estadoFiscal: 'certificado' });

    await e.avisar({ resultado: 'certificada' });

    expect(e.rechazadas).toEqual([]);
    expect(e.acuses()).toBe(1);
  });

  it('sin ver la venta no acusa recibo, para que se vuelva a avisar', async () => {
    const e = armar(null);

    await e.avisar();

    expect(e.acuses()).toBe(0);
  });

  it.each([{ recurso: 'otro.modulo' }, { operacion: 'anular' as const }])(
    'no atiende lo que no es la emisión de una venta: %o',
    async (cambios) => {
      const e = armar(PENDIENTE);

      await e.avisar(cambios);

      expect(e.rechazadas).toEqual([]);
      expect(e.acuses()).toBe(0);
    },
  );
});
