import { describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { SolicitudDetalladaDto } from '../../dto/solicitud-detallada.dto.js';
import type { ConsultasDeAprobadores } from '../../puertos/consultas-de-aprobadores.js';
import type { ConsultasDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import { operador } from '../cheques/soporte-de-pruebas-de-cheques.js';
import { ListarSolicitudes } from './listar-solicitudes.js';

const solicitud = (cambios: Partial<SolicitudDetalladaDto>) =>
  ({
    id: 'a',
    numero: 7,
    estado: 'solicitada',
    tipo: 'cheque',
    aprobacionesRequeridas: 2,
    solicitadaPor: 'solicitante',
    aprobaciones: [],
    ...cambios,
  }) as SolicitudDetalladaDto;

function listar(solicitudes: SolicitudDetalladaDto[], disponibles: number) {
  const excluidos: string[] = [];
  const aprobadores: ConsultasDeAprobadores = {
    async contarQuePuedenAprobar({ usuarioId }) {
      excluidos.push(usuarioId);
      return disponibles;
    },
  };
  const consultas = {
    listar: async () => ({ solicitudes, total: solicitudes.length }),
    contarSinReferencia: async () => 0,
  } as unknown as ConsultasDeSolicitudes;
  const caso = new ListarSolicitudes({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas,
    politica: { diasSinReferencia: async () => 5 },
    aprobadores,
  });
  return { excluidos, resultado: caso.ejecutar({ operador, puede: () => true }, {}) };
}

describe('aviso A-9 en la bandeja', () => {
  it('avisa de la pendiente que pide más aprobadores de los que hay, sin contar a quien la pidió', async () => {
    const { excluidos, resultado } = listar([solicitud({})], 1);
    const { avisos } = await resultado;
    expect(excluidos).toEqual(['solicitante']);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ codigo: 'aprobadores_insuficientes' });
    expect(avisos[0]?.mensaje).toContain('Solicitud 7');
  });

  it('no avisa si alcanzan o si la solicitud ya no está pendiente', async () => {
    expect((await listar([solicitud({})], 2).resultado).avisos).toEqual([]);
    expect((await listar([solicitud({ estado: 'aprobada' })], 0).resultado).avisos).toEqual([]);
  });
});
