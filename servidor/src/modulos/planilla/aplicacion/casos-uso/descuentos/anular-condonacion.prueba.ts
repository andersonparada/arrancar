import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { AnularCondonacion } from './anular-condonacion.js';

type Dependencias = ConstructorParameters<typeof AnularCondonacion>[0];

const operador = { usuarioId: 'quien-anula' } as Operador;
const vista = { verMontos: true, verEmbargos: true, condonarAnticipos: true } as VistaDeDescuentos;

/** Solo lo que se toca hasta retirar el par de novedades; `retiradas` es lo que alcanza a ver quien anula. */
const conNovedadesRetiradas = (retiradas: number) =>
  new AnularCondonacion({
    unidadDeTrabajo: { ejecutar: (_: unknown, accion: () => unknown) => accion() },
    descuentos: { bloquear: async () => ({}) },
    consultas: { obtener: async () => ({ clase: 'deuda_con_el_patrono' }) },
    condonaciones: {
      bloquear: async () => ({ id: 'c', estado: 'vigente', novedadId: 'n', registradaPor: 'otra-persona' }),
      anular: async () => undefined,
    },
    reloj: { hoy: async () => '2026-12-22' },
    novedadesDeDescuentos: { retirarDelDocumento: async () => retiradas },
  } as unknown as Dependencias);

describe('anular una condonación cuyas novedades no se ven completas', () => {
  it('se rechaza: retirar solo una dejaría el par descuadrado', async () => {
    const anulacion = conNovedadesRetiradas(1).ejecutar(operador, {
      descuentoId: '6f1c2f6e-6f1a-4a53-9d3e-2b8b4a0f0c11',
      condonacionId: 'c',
      motivo: 'Se registró por equivocación',
      vista,
    });

    await expect(anulacion).rejects.toMatchObject({ codigo: 'condonacion_fuera_de_alcance' });
  });
});
