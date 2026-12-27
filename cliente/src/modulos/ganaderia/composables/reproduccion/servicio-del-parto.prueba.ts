import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { apiReproduccion, type Parto, type Servicio } from '../../servicios/reproduccion.api';
import { datosDeParto, partoNuevo } from './edicion-de-parto';
import { SIN_SERVICIO, servicioDelParto, serviciosDelParto } from './servicio-del-parto';
import { usarVentanasDeReproduccion } from './usar-ventanas-de-reproduccion';

const servicio = (id: string, fecha: string, macho: string | null): Servicio => ({
  id,
  hembraId: 'y1',
  arete: 'Y-1',
  fecha,
  tipo: 'monta_natural',
  toroId: macho,
  toroArete: macho,
  toroExterno: null,
  responsable: null,
  jornadaId: null,
});

const parto = (fecha: string, estado: Parto['estado'] = 'vigente') => ({ fecha, estado }) as Parto;

const historia = {
  servicios: [servicio('viejo', '2024-01-01', 'caballo'), servicio('s1', '2025-09-01', 'burro')],
  partos: [parto('2024-12-01'), parto('2025-10-01', 'anulado')],
};

describe('el servicio del que viene un parto', () => {
  it('propone el último posterior al parto anterior y deja cambiarlo o quitarlo', () => {
    expect(serviciosDelParto(historia, '2026-08-10').map((s) => s.id)).toEqual(['s1']);
    expect(servicioDelParto(historia, '2026-08-10', null)).toBe('s1');
    expect(servicioDelParto(historia, '2026-08-10', SIN_SERVICIO)).toBe(SIN_SERVICIO);
    expect(servicioDelParto(historia, '2025-08-01', null)).toBe(SIN_SERVICIO);
  });

  it('con machos distintos elige la persona', () => {
    const dos = {
      servicios: [...historia.servicios, servicio('s2', '2025-10-01', 'caballo')],
      partos: historia.partos,
    };
    const edicion = { ...partoNuevo({ id: 'y1', rotulo: 'Y-1' }, '2026-08-10'), historia: dos };
    const contexto = { clave: 'c', unidad: 'kg' as const, hoy: '2026-08-10' };

    expect(servicioDelParto(dos, '2026-08-10', null)).toBeNull();
    expect(datosDeParto(edicion, contexto)).toMatchObject({ errores: { servicioId: expect.any(String) } });
    expect(datosDeParto({ ...edicion, tipo: 'aborto', servicioElegido: 's1' }, contexto)).toMatchObject({
      datos: { servicioId: 's1' },
    });
  });
});

describe('la ventana de parto', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('trae la historia de la madre y manda el servicio propuesto', async () => {
    vi.spyOn(apiReproduccion, 'deLaHembra').mockResolvedValue(historia as never);
    const registrar = vi.spyOn(apiReproduccion, 'registrarParto').mockRejectedValue(new Error('sin señal'));
    const ventana = usarVentanasDeReproduccion(() => {}).parto;

    await ventana.abrir(partoNuevo({ id: 'y1', rotulo: 'Y-1' }, '2026-08-10'));
    ventana.edicion.value.crias[0]!.sexo = 'hembra';
    await ventana.guardar();

    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ madreId: 'y1', servicioId: 's1' }));
  });

  it('mientras no llega la historia no manda el parto', async () => {
    const contexto = { clave: 'c', unidad: 'kg' as const, hoy: '2026-08-10' };
    const edicion = partoNuevo({ id: 'y1', rotulo: 'Y-1' }, '2026-08-10');

    expect(datosDeParto(edicion, contexto)).toMatchObject({ errores: { servicioId: expect.any(String) } });
  });
});
