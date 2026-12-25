import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PagoRegistrado } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import { AnularPagoDeRetencion } from './anular-pago-de-retencion.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

const PAGO = {
  id: 'pago',
  numero: 1,
  anio: 2026,
  estado: 'vigente',
  deEmbargo: false,
  forma: 'transferencia',
  movimientoId: 'movimiento',
  medioReal: null,
  cuentaDeEntrega: null,
  fecha: '2026-03-20',
  montoCentavos: 1000,
  coincidencias: [],
  renglones: [],
  incompleto: false,
} as unknown as PagoRegistrado;

/** Lo que Bancos responde al anular su movimiento, y la fecha que queda en el pago. */
async function fechaGuardada(enBancos: { forma: string; fechaDelInverso: string | null }) {
  const anular = vi.fn();
  const publicar = vi.fn();
  const dependencias = {
    unidadDeTrabajo: { ejecutar: (_: Operador, operacion: () => Promise<unknown>) => operacion() },
    pagos: {
      porId: vi.fn().mockResolvedValue(PAGO),
      anular,
      origenContable: vi.fn().mockResolvedValue({ clase: 'cuota_sindical', referencia: null }),
    },
    eventos: { publicar },
    periodos: { estadoDe: vi.fn().mockResolvedValue({ abierta: true }) },
    reloj: { hoy: vi.fn().mockResolvedValue('2026-05-04') },
    bancos: {
      estaActivo: vi.fn().mockResolvedValue(true),
      anularMovimiento: vi.fn().mockResolvedValue(enBancos),
      cuentaDelMovimiento: vi.fn().mockResolvedValue('cuenta'),
    },
    auditoria: { registrar: vi.fn() },
  } as unknown as DependenciasDeRetenciones;
  const vista = { verEmbargos: true, verMontos: true } as VistaDeDescuentos;
  await new AnularPagoDeRetencion(dependencias).ejecutar({} as Operador, {
    pagoId: PAGO.id,
    motivo: 'Se anotó por equivocación',
    fecha: '2026-05-04',
    vista,
  });
  const { fecha } = anular.mock.calls[0]![1] as { fecha: string };
  expect(publicar.mock.calls[0]![0][0].datos).toMatchObject({
    fechaDeAnulacion: fecha,
    anulacionEnBancos: enBancos.forma === 'sin_inverso' ? 'sin_inverso' : 'con_inverso',
  });
  return fecha;
}

describe('la fecha contable de la anulación (A4, A8)', () => {
  it('con el mes del pago cerrado, Bancos hace el inverso en la fecha abierta y esa queda', async () => {
    await expect(fechaGuardada({ forma: 'inverso', fechaDelInverso: '2026-05-04' })).resolves.toBe('2026-05-04');
  });

  it('si Bancos anula sin inverso, queda el día del pago', async () => {
    await expect(fechaGuardada({ forma: 'sin_inverso', fechaDelInverso: null })).resolves.toBe('2026-03-20');
  });
});
