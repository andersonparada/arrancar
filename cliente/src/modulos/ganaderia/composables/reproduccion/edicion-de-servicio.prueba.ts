import { describe, expect, it } from 'vitest';
import { datosDeServicio, servicioNuevo } from './edicion-de-servicio';

const hembra = { id: 'h-1', rotulo: '0123' };
const contexto = { clave: 'clave-1', hoy: '2026-12-01' };

describe('registrar un servicio', () => {
  it('parte de hoy, monta natural y con quien lo registra', () => {
    const edicion = servicioNuevo(hembra, 'Ana', '2026-12-01');
    expect(edicion).toMatchObject({ abierta: true, fecha: '2026-12-01', tipo: 'monta_natural', responsable: 'Ana' });
  });

  it('sin toro es la monta en potrero: los dos toros van vacíos', () => {
    const resultado = datosDeServicio(servicioNuevo(hembra, 'Ana', '2026-12-01'), contexto);
    expect(resultado).toEqual({
      datos: {
        hembraId: 'h-1',
        fecha: '2026-12-01',
        tipo: 'monta_natural',
        toroId: null,
        toroExterno: null,
        responsable: 'Ana',
        jornadaId: null,
        claveDeCaptura: 'clave-1',
      },
    });
  });

  it('manda la jornada y limpia el texto del toro ajeno', () => {
    const edicion = {
      ...servicioNuevo(hembra, '  ', '2026-12-01'),
      tipo: 'inseminacion' as const,
      toroExterno: ' Pajilla 7 ',
    };
    const resultado = datosDeServicio(edicion, { ...contexto, jornadaId: 'j-1' });
    expect(resultado).toMatchObject({
      datos: { tipo: 'inseminacion', toroExterno: 'Pajilla 7', responsable: null, jornadaId: 'j-1' },
    });
  });

  it('no deja elegir un toro del hato y escribir otro ajeno', () => {
    const edicion = { ...servicioNuevo(hembra, 'Ana', '2026-12-01'), toroId: 't-1', toroExterno: 'Otro' };
    expect(datosDeServicio(edicion, contexto)).toEqual({
      errores: { toroExterno: 'Elija el toro de la lista o escriba el toro ajeno, no los dos.' },
    });
  });

  it('no acepta una fecha futura ni vacía', () => {
    const futura = { ...servicioNuevo(hembra, 'Ana', '2026-12-02') };
    expect(datosDeServicio(futura, contexto)).toMatchObject({ errores: { fecha: expect.stringContaining('futura') } });
    const vacia = { ...servicioNuevo(hembra, 'Ana', '') };
    expect(datosDeServicio(vacia, contexto)).toMatchObject({ errores: { fecha: 'Escriba la fecha.' } });
  });
});
