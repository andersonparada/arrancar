import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Partida } from '../../../dominio/partida.js';
import { RegenerarPeriodo, type DependenciasDeRegeneracion } from './regenerar-periodo.js';

const marzo = { ejercicio: 2026, mes: 3 };
const operador = { usuarioId: 'u1' } as unknown as Operador;

const partidaFalsa = (id: string) =>
  ({
    id: { valor: id },
    anular: vi.fn(),
    instantanea: () => ({ hechoEventoId: `evento-${id}` }),
  }) as unknown as Partida;

/** Una línea de lectura reservada (un embargo) y una corriente. */
const lineas = [
  { referenciaReservada: 'Orden 7', terceroId: 't1', terceroNombre: 'Ana Pérez' },
  { referenciaReservada: null, terceroId: 't2', terceroNombre: 'Proveedor' },
];

function armar(conReversaAjena: boolean) {
  const original = partidaFalsa('p1');
  const dependencias = {
    unidadDeTrabajo: { ejecutar: (_o: unknown, accion: () => Promise<unknown>) => accion() },
    inicios: { bloquearContabilizacion: vi.fn() },
    periodos: { bloquear: async () => ({ periodo: { exigirAbierto: vi.fn() } }) },
    automaticas: { vigentes: async () => [original] },
    hechos: { volverAPendiente: vi.fn() },
    reprocesador: { ejecutar: vi.fn() },
    partidas: { guardar: vi.fn(), tieneReversa: async () => conReversaAjena },
    consultasDePartidas: {
      obtener: async (id: string) =>
        id === 'p1' ? { numero: 45, reversadaPorId: 'r1', lineas } : { fecha: '2026-04-02' },
    },
    auditoria: { registrar: vi.fn() },
  } as unknown as DependenciasDeRegeneracion;
  return { caso: new RegenerarPeriodo(dependencias), dependencias };
}

describe('RegenerarPeriodo con reversas', () => {
  it('rechaza si una partida del mes tiene su reversa vigente en otro mes', async () => {
    const { caso, dependencias } = armar(true);

    await expect(caso.ejecutar(operador, marzo)).rejects.toMatchObject({
      codigo: 'reversa_en_otro_periodo',
      message:
        'No se puede regenerar marzo de 2026: la partida 45 tiene su reversa en abril de 2026. ' +
        'Corrija el dato con una partida manual.',
    });
    expect(dependencias.hechos.volverAPendiente).not.toHaveBeenCalled();
  });

  it('regenera si ninguna partida tiene reversa fuera del mes', async () => {
    const { caso } = armar(false);

    await expect(caso.ejecutar(operador, marzo)).resolves.toMatchObject({ anuladas: 1 });
  });
});

describe('RegenerarPeriodo y la auditoría', () => {
  it('no guarda el tercero de las líneas de lectura reservada', async () => {
    const { caso, dependencias } = armar(false);

    await caso.ejecutar(operador, marzo);

    const [entrada] = vi.mocked(dependencias.auditoria.registrar).mock.calls[0]!;
    expect(entrada.anterior).toMatchObject({
      lineas: [{ terceroId: null, terceroNombre: null }, { terceroNombre: 'Proveedor' }],
    });
  });
});
