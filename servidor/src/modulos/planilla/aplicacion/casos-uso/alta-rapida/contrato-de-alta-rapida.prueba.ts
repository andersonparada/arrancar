import { describe, expect, it } from 'vitest';
import type { SolicitudDeAltaRapida } from '../../dto/trabajador.dto.js';
import { contratoDeAltaRapida } from './contrato-de-alta-rapida.js';

const solicitud = (cambios: Partial<SolicitudDeAltaRapida> = {}): SolicitudDeAltaRapida => ({
  localidadId: 'l',
  puestoId: 'p',
  grupoDePagoId: 'g',
  fechaDeInicio: '2026-03-02',
  fechaDeFinEstimada: '2026-06-30',
  personas: [],
  ...cambios,
});
const antiguedad = { antiguedadDesde: '2026-03-02' };
const temporal = (modalidadTemporal: 'hecho' | 'fecha') => ({
  naturalezaDelPuesto: 'temporal' as const,
  modalidadTemporal,
});

describe('contrato del alta rápida', () => {
  it('un puesto temporal sin tipo da plazo fijo por hecho con el predeterminado', () => {
    const contrato = contratoDeAltaRapida(
      solicitud({ descripcionDelHecho: 'Fin de la cosecha de tabaco 2026' }),
      temporal('hecho'),
      antiguedad,
    );
    expect(contrato).toMatchObject({ tipoDeContrato: 'plazo_fijo', modalidadDelPlazo: 'hecho' });
    expect(contrato.descripcionDelHecho).toBe('Fin de la cosecha de tabaco 2026');
  });

  it('por hecho sin descripción sale con la modalidad por hecho, para que el dominio pida el hecho', () => {
    const contrato = contratoDeAltaRapida(solicitud(), temporal('hecho'), antiguedad);
    expect(contrato).toMatchObject({ modalidadDelPlazo: 'hecho', descripcionDelHecho: null });
  });

  it('con el predeterminado «fecha» da plazo fijo por fecha', () => {
    expect(contratoDeAltaRapida(solicitud(), temporal('fecha'), antiguedad)).toMatchObject({
      tipoDeContrato: 'plazo_fijo',
      modalidadDelPlazo: 'fecha',
    });
  });

  it('un tipo pedido manda sobre el predeterminado y un puesto permanente es indefinido', () => {
    const pedido = solicitud({ tipoDeContrato: 'plazo_fijo' });
    expect(contratoDeAltaRapida(pedido, temporal('hecho'), antiguedad)).toMatchObject({ modalidadDelPlazo: 'fecha' });
    const permanente = { naturalezaDelPuesto: 'permanente' as const, modalidadTemporal: 'hecho' as const };
    expect(contratoDeAltaRapida(solicitud(), permanente, antiguedad)).toMatchObject({
      tipoDeContrato: 'indefinido',
      modalidadDelPlazo: null,
    });
  });
});
