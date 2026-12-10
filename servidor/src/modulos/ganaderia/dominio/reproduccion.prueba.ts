import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import {
  CriasPorPartoFueraDeRango,
  DiagnosticoInvalido,
  EspecieSinReproduccion,
  EventoSoloParaHembras,
  PartoInvalido,
  ServicioInvalido,
} from './errores-de-reproduccion.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';
import { Diagnostico, type DatosDeDiagnostico } from './diagnostico.js';
import { exigirHembraQueSeReproduce } from './hembra-que-se-reproduce.js';
import { seAbreLactancia } from './lactancia.js';
import { Parto, type DatosDeParto } from './parto.js';
import { Servicio, type DatosDeServicio } from './servicio.js';

const empresa = Identificador.nuevo<'Empresa'>();

const datosDeServicio: DatosDeServicio = {
  fecha: '2026-03-01',
  tipo: 'monta_natural',
  toroId: null,
  toroExterno: null,
  responsable: null,
  jornadaId: null,
  claveDeCaptura: null,
};

describe('Servicio', () => {
  it('registra la monta en potrero sin toro y limpia los textos', () => {
    const servicio = Servicio.registrar(empresa, 'h1', { ...datosDeServicio, responsable: '  Don Pedro ' });

    expect(servicio.instantanea()).toMatchObject({ hembraId: 'h1', toroId: null, responsable: 'Don Pedro' });
  });

  it('rechaza el toro propio junto al ajeno y un tipo que no existe', () => {
    const juntos = { ...datosDeServicio, toroId: 'toro', toroExterno: 'Pajilla 7' };

    expect(() => Servicio.registrar(empresa, 'h1', juntos)).toThrow(ServicioInvalido);
    expect(() => Servicio.registrar(empresa, 'h1', { ...datosDeServicio, tipo: 'otro' as never })).toThrow(
      ServicioInvalido,
    );
  });

  it('un reintento coincide solo si dice lo mismo', () => {
    const servicio = Servicio.registrar(empresa, 'h1', datosDeServicio);

    expect(servicio.coincideCon({ ...datosDeServicio, hembraId: 'h1' })).toBe(true);
    expect(servicio.coincideCon({ ...datosDeServicio, hembraId: 'h1', fecha: '2026-03-02' })).toBe(false);
  });
});

const datosDeDiagnostico: DatosDeDiagnostico = {
  fecha: '2026-05-01',
  metodo: 'palpacion',
  resultado: 'prenada',
  diasDeGestacion: 60,
  servicioId: null,
  jornadaId: null,
  claveDeCaptura: null,
};

describe('Diagnostico', () => {
  it('una preñada lleva sus días de gestación y su fecha probable', () => {
    const diagnostico = Diagnostico.registrar(empresa, 'h1', {
      ...datosDeDiagnostico,
      fechaProbableDeParto: '2026-12-09',
    });

    expect(diagnostico.instantanea()).toMatchObject({ diasDeGestacion: 60, fechaProbableDeParto: '2026-12-09' });
  });

  it('exige días de gestación a la preñada y se los prohíbe a la vacía', () => {
    const sinDias = { ...datosDeDiagnostico, diasDeGestacion: null, fechaProbableDeParto: null };
    const vaciaConDias = { ...datosDeDiagnostico, resultado: 'vacia' as const, fechaProbableDeParto: null };

    expect(() => Diagnostico.registrar(empresa, 'h1', sinDias)).toThrow(DiagnosticoInvalido);
    expect(() => Diagnostico.registrar(empresa, 'h1', vaciaConDias)).toThrow(DiagnosticoInvalido);
  });

  it('rechaza días de gestación fuera de 0 a 300', () => {
    const fuera = { ...datosDeDiagnostico, diasDeGestacion: 301, fechaProbableDeParto: null };

    expect(() => Diagnostico.registrar(empresa, 'h1', fuera)).toThrow(DiagnosticoInvalido);
  });
});

const datosDeParto: DatosDeParto = {
  fecha: '2026-12-01',
  tipo: 'normal',
  criasVivas: 1,
  criasMuertas: 0,
  criasMomificadas: 0,
  servicioId: null,
  claveDeCaptura: null,
};

const parirComo = (cambios: Partial<DatosDeParto>, especie: 'bovino' | 'bubalino' | 'porcino' = 'bovino') =>
  Parto.registrar(empresa, { ...datosDeParto, ...cambios, madreId: 'm1', especie });

describe('Parto', () => {
  it('registra un parto normal de una cría viva', () => {
    expect(parirComo({}).instantanea()).toMatchObject({ estado: 'vigente', criasVivas: 1, madreId: 'm1' });
  });

  it('un aborto no tiene crías vivas y puede no tener ninguna cría', () => {
    expect(() => parirComo({ tipo: 'aborto', criasVivas: 0 })).not.toThrow();
    expect(() => parirComo({ tipo: 'aborto', criasVivas: 1 })).toThrow(PartoInvalido);
    expect(() => parirComo({ tipo: 'nacido_muerto', criasVivas: 0, criasMuertas: 0 })).toThrow(PartoInvalido);
  });

  it('un parto sin ninguna cría no es aborto: se rechaza', () => {
    expect(() => parirComo({ criasVivas: 0 })).toThrow(PartoInvalido);
  });

  it('el máximo de crías es por especie: dos bovinos pasan, cinco no; el cerdo admite más', () => {
    expect(() => parirComo({ criasVivas: 2 })).not.toThrow();
    expect(() => parirComo({ criasVivas: 5 })).toThrow(CriasPorPartoFueraDeRango);
    expect(() => parirComo({ criasVivas: 3 }, 'bubalino')).toThrow(CriasPorPartoFueraDeRango);
    expect(() => parirComo({ criasVivas: 12, criasMuertas: 1, criasMomificadas: 2 }, 'porcino')).not.toThrow();
  });

  it('cuenta las momificadas contra el máximo y rechaza conteos fuera de 0 a 30', () => {
    expect(() => parirComo({ criasVivas: 4, criasMomificadas: 1 })).toThrow(CriasPorPartoFueraDeRango);
    expect(() => parirComo({ criasMomificadas: 31 })).toThrow(PartoInvalido);
    expect(() => parirComo({ criasMuertas: -1 })).toThrow(PartoInvalido);
  });

  it('se anula una vez, con un motivo de 5 a 300 letras', () => {
    const parto = parirComo({});
    const anulacion = { por: 'u1', en: new Date('2026-12-02T00:00:00Z') };

    expect(() => parto.anular({ ...anulacion, motivo: 'no' })).toThrow(MotivoMuyCorto);
    parto.anular({ ...anulacion, motivo: ' Se capturó en otra vaca ' });

    expect(parto.instantanea()).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se capturó en otra vaca' });
    expect(() => parto.anular({ ...anulacion, motivo: 'Otra vez' })).toThrow(CambioSinEfecto);
  });
});

describe('exigirHembraQueSeReproduce', () => {
  const vaca = {
    sexo: 'hembra' as const,
    especie: 'bovino' as const,
    estado: 'en_hato' as const,
    fechaDeAlta: '2026-01-01',
  };
  const evento = { fecha: '2026-03-01', nombre: 'El servicio' };

  it('acepta a una hembra del hato', () => {
    expect(() => exigirHembraQueSeReproduce(vaca, evento)).not.toThrow();
  });

  it('rechaza machos, especies que no se reproducen y fechas anteriores al alta', () => {
    expect(() => exigirHembraQueSeReproduce({ ...vaca, sexo: 'macho' }, evento)).toThrow(EventoSoloParaHembras);
    expect(() => exigirHembraQueSeReproduce({ ...vaca, especie: 'mular' }, evento)).toThrow(EspecieSinReproduccion);
    expect(() => exigirHembraQueSeReproduce(vaca, { ...evento, fecha: '2025-12-31' })).toThrow(/anterior al alta/);
  });
});

describe('seAbreLactancia', () => {
  it('solo en especies que se ordeñan y con propósito de leche o doble propósito', () => {
    expect(seAbreLactancia('bovino', 'leche')).toBe(true);
    expect(seAbreLactancia('bubalino', 'doble_proposito')).toBe(true);
    expect(seAbreLactancia('bovino', 'cria')).toBe(false);
    expect(seAbreLactancia('porcino', 'leche')).toBe(false);
  });
});
