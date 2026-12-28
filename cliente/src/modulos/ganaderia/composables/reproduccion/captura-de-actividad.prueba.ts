import { describe, expect, it } from 'vitest';
import {
  actividadesDisponibles,
  eligeDeUnaLista,
  esActividadDeManga,
  notaDeDeshacer,
  textoDeCantidad,
} from './actividades-de-manga';
import {
  edicionDeActividadNueva,
  envioDeLaActividad,
  queFaltaParaLaActividad,
  resumenDelEnvio,
  textosDeLaManga,
} from './captura-de-actividad';

const animal = { id: 'a-1', rotulo: '0123' };
const detalle = { fecha: '2026-12-01', jornadaId: 'j-1', responsable: 'Ana', unidad: 'kg' as const, hoy: '2026-12-01' };
const contexto = { ...detalle, animal, clave: 'clave-1' };

describe('qué actividades ve cada usuario', () => {
  it('solo las que sus permisos permiten', () => {
    const solo = (permisos: string[]) => actividadesDisponibles((p) => permisos.includes(p)).map((a) => a.valor);
    expect(solo(['ganaderia.pesajes.crear'])).toEqual(['pesaje']);
    expect(solo(['ganaderia.reproduccion.crear'])).toEqual(['servicios', 'palpacion', 'destete']);
    expect(solo(['ganaderia.animales.editar'])).toEqual(['aretear']);
    expect(solo([])).toEqual([]);
  });

  it('aretear y destetar se eligen de una lista; la sanidad aún no se captura aquí', () => {
    expect(eligeDeUnaLista('aretear')).toBe(true);
    expect(eligeDeUnaLista('destete')).toBe(true);
    expect(eligeDeUnaLista('servicios')).toBe(false);
    expect(esActividadDeManga('sanidad')).toBe(false);
  });

  it('cuenta los registros con el nombre de la actividad', () => {
    expect(textoDeCantidad('servicios', 1)).toBe('1 servicio');
    expect(textoDeCantidad('palpacion', 3)).toBe('3 palpaciones');
    expect(textoDeCantidad('pesaje', 2)).toBe('2 animales pesados');
    expect(notaDeDeshacer('destete')).toMatch(/ficha/);
    expect(notaDeDeshacer('servicios')).toBe('');
  });
});

describe('qué se envía por cada animal de la manga', () => {
  it('servicios: el error nombra al padre según la especie del animal elegido', () => {
    const edicion = { ...edicionDeActividadNueva(), toroId: 't', toroExterno: 'Pajilla 7' };
    const de = (especie?: 'porcino') =>
      envioDeLaActividad('servicios', edicion, { ...contexto, animal: { ...animal, especie } });
    expect(de('porcino')).toHaveProperty('errores.toroExterno', expect.stringContaining('verraco'));
    expect(de()).toHaveProperty('errores.toroExterno', expect.stringContaining('toro'));
  });

  it('servicios: a la cerda no le llega la transferencia que quedó elegida de una vaca', () => {
    const edicion = { ...edicionDeActividadNueva(), tipoDeServicio: 'transferencia' as const };
    const cerda = { ...contexto, animal: { ...animal, especie: 'porcino' as const } };
    expect(envioDeLaActividad('servicios', edicion, cerda)).toMatchObject({
      datos: { datos: { tipo: 'monta_natural' } },
    });
  });

  it('servicios: usa la fecha de la manga, la jornada y el responsable', () => {
    const edicion = { ...edicionDeActividadNueva(), tipoDeServicio: 'inseminacion' as const, toroExterno: 'Pajilla 7' };
    expect(envioDeLaActividad('servicios', edicion, contexto)).toEqual({
      datos: {
        actividad: 'servicios',
        datos: {
          hembraId: 'a-1',
          fecha: '2026-12-01',
          tipo: 'inseminacion',
          toroId: null,
          toroExterno: 'Pajilla 7',
          responsable: 'Ana',
          jornadaId: 'j-1',
          claveDeCaptura: 'clave-1',
        },
      },
    });
  });

  it('palpación: sin resultado no se puede guardar', () => {
    const resultado = envioDeLaActividad('palpacion', edicionDeActividadNueva(), contexto);
    expect(resultado).toMatchObject({ errores: { resultado: expect.any(String) } });
  });

  it('palpación: preñada con días', () => {
    const edicion = { ...edicionDeActividadNueva(), resultado: 'prenada' as const, diasDeGestacion: '90' };
    expect(envioDeLaActividad('palpacion', edicion, contexto)).toMatchObject({
      datos: { actividad: 'palpacion', datos: { resultado: 'prenada', diasDeGestacion: 90, jornadaId: 'j-1' } },
    });
  });

  it('destete: el peso se convierte a kilos y es opcional', () => {
    expect(envioDeLaActividad('destete', edicionDeActividadNueva(), contexto)).toMatchObject({
      datos: { actividad: 'destete', datos: { animalId: 'a-1', pesoKg: null } },
    });
    const conPeso = { ...edicionDeActividadNueva(), peso: '180' };
    expect(envioDeLaActividad('destete', conPeso, contexto)).toMatchObject({
      datos: { datos: { pesoKg: '180.00' } },
    });
  });

  it('aretear: pide el número', () => {
    expect(envioDeLaActividad('aretear', edicionDeActividadNueva(), contexto)).toMatchObject({
      errores: { nuevo: expect.any(String) },
    });
    const edicion = { ...edicionDeActividadNueva(), arete: '0456' };
    expect(envioDeLaActividad('aretear', edicion, contexto)).toMatchObject({
      datos: { actividad: 'aretear', datos: { animalId: 'a-1', cambio: { campo: 'arete', nuevo: '0456' } } },
    });
  });

  it('el pesaje no se captura con este envío', () => {
    expect(envioDeLaActividad('pesaje', edicionDeActividadNueva(), contexto)).toHaveProperty('errores');
  });
});

describe('qué falta para tocar «Siguiente»', () => {
  const entrada = { detalle, edicion: edicionDeActividadNueva() };

  it('sin animal dice cómo elegirlo según la actividad', () => {
    expect(queFaltaParaLaActividad('servicios', null, entrada)).toMatch(/arete/);
    expect(queFaltaParaLaActividad('destete', null, entrada)).toMatch(/lista/);
  });

  it('con el animal elegido dice lo primero que falta, o nada', () => {
    expect(queFaltaParaLaActividad('palpacion', animal, entrada)).toMatch(/resultado/);
    expect(queFaltaParaLaActividad('servicios', animal, entrada)).toBe('');
  });
});

describe('qué quedó anotado y qué se dice al terminar', () => {
  it('resume cada envío', () => {
    const servicios = envioDeLaActividad('servicios', edicionDeActividadNueva(), contexto);
    const palpacion = envioDeLaActividad(
      'palpacion',
      { ...edicionDeActividadNueva(), resultado: 'prenada', diasDeGestacion: '60' },
      contexto,
    );
    if ('errores' in servicios || 'errores' in palpacion) throw new Error('debían armarse');
    expect(resumenDelEnvio(servicios.datos, String)).toBe('Monta natural');
    expect(resumenDelEnvio(palpacion.datos, String)).toBe('Preñada · 60 días');
  });

  it('al pesar conserva el texto de siempre; en las demás cuenta registros y faltantes', () => {
    const mostrar = (kilos: number) => `${kilos} kg`;
    const pesaje = { cabezas: 2, promedioKg: 300 };
    expect(textosDeLaManga({ actividad: 'pesaje', cantidad: 2, pesaje, faltan: 3 }, mostrar)).toEqual({
      cierre: 'Se pesaron 2 animales (promedio 300 kg) y faltan 3 del lote.',
      final: '2 animales pesados, promedio 300 kg.',
    });
    expect(textosDeLaManga({ actividad: 'servicios', cantidad: 4, pesaje, faltan: null }, mostrar)).toEqual({
      cierre: 'Se registraron 4 servicios.',
      final: '4 servicios.',
    });
  });
});
