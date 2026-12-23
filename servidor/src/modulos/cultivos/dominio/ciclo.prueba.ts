import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Ciclo, type DatosDeCiclo } from './ciclo.js';
import { HechoPosteriorAlOcupanteNuevo } from './errores-de-reapertura.js';
import { CicloInvalido, CicloNoAbierto } from './errores-de-ciclos.js';

const empresaId = Identificador.nuevo<'Empresa'>();

export const datosDeCicloDePrueba = (cambios: Partial<DatosDeCiclo> = {}): DatosDeCiclo => ({
  codigo: 'MAIZ-2026',
  nombre: ' Maíz de primera ',
  localidadId: crypto.randomUUID(),
  clase: 'anual',
  cultivoId: crypto.randomUUID(),
  variedadId: null,
  destinoId: null,
  plantacionId: null,
  asociadoACicloId: null,
  divididoDeCicloId: null,
  fechaDeSiembraPlaneada: '2026-05-10',
  fechaDeCosechaEsperada: '2026-10-30',
  produccionEsperada: '120.5',
  observaciones: null,
  parcelas: [
    {
      parcelaId: crypto.randomUUID(),
      areaSembradaCentesimas: 700_000,
      cantidadOriginal: null,
      unidadOriginal: null,
      varasPorLadoDeCuerda: null,
      factorDeOcupacion: '1',
    },
  ],
  ...cambios,
});

describe('Ciclo', () => {
  it('nace planificado y recorta el nombre', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());

    expect(ciclo.instantanea()).toMatchObject({
      estado: 'planificado',
      nombre: 'Maíz de primera',
      fechaDeSiembra: null,
    });
  });

  it.each([
    ['código en minúsculas', { codigo: 'maiz' }],
    ['cosecha antes de la siembra', { fechaDeCosechaEsperada: '2026-05-01' }],
    ['fecha que no existe', { fechaDeSiembraPlaneada: '2026-02-30' }],
    ['producción en cero', { produccionEsperada: '0' }],
    ['sin parcelas', { parcelas: [] }],
    ['anual con plantación', { plantacionId: crypto.randomUUID() }],
    ['formación sin plantación', { clase: 'formacion' as const }],
  ])('rechaza %s', (_caso, cambios) => {
    expect(() => Ciclo.crear(empresaId, datosDeCicloDePrueba(cambios))).toThrow(CicloInvalido);
  });

  it('rechaza una parcela repetida', () => {
    const datos = datosDeCicloDePrueba();
    const [parcela] = datos.parcelas;

    expect(() => Ciclo.crear(empresaId, { ...datos, parcelas: [parcela!, parcela!] })).toThrow(CicloInvalido);
  });

  it('la siembra real lo pasa a en curso y ocupa desde ese día', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());

    ciclo.registrarSiembra('2026-05-12');

    expect(ciclo.instantanea()).toMatchObject({ estado: 'en_curso', fechaDeSiembra: '2026-05-12' });
    expect(ciclo.rango()).toEqual({ desde: '2026-05-12', hasta: '2026-10-30' });
  });

  it('rechaza una siembra real posterior a la cosecha esperada', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba({ fechaDeCosechaEsperada: '2026-10-30' }));

    expect(() => ciclo.registrarSiembra('2026-11-01')).toThrow(CicloInvalido);
  });

  it('no deja mover la cosecha esperada antes de la siembra real', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    ciclo.registrarSiembra('2026-06-01');
    const {
      codigo: _a,
      clase: _b,
      localidadId: _c,
      cultivoId: _d,
      plantacionId: _e,
      divididoDeCicloId: _f,
      ...resto
    } = datosDeCicloDePrueba({ fechaDeCosechaEsperada: '2026-05-20', fechaDeSiembraPlaneada: '2026-05-10' });

    expect(() => ciclo.cambiarDatos(resto)).toThrow(CicloInvalido);
  });

  it('anulado ya no admite cambios', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    ciclo.anular({ fecha: '2026-06-01', motivo: 'Se sembró en otro lote' });

    expect(ciclo.estaAbierto()).toBe(false);
    expect(() => ciclo.registrarSiembra('2026-06-02')).toThrow(CicloNoAbierto);
  });

  it('exige un motivo para anular', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());

    expect(() => ciclo.anular({ fecha: '2026-06-01', motivo: '  ' })).toThrow(CicloInvalido);
  });

  it('al cambiar datos conserva la clase, la localidad y el cultivo', () => {
    const datos = datosDeCicloDePrueba();
    const ciclo = Ciclo.crear(empresaId, datos);
    const { codigo, clase, localidadId, cultivoId, plantacionId, divididoDeCicloId, ...cambios } = datos;

    ciclo.cambiarDatos({ ...cambios, nombre: 'Otro nombre' });

    expect(ciclo.instantanea()).toMatchObject({ codigo, clase, localidadId, cultivoId, nombre: 'Otro nombre' });
    expect([plantacionId, divididoDeCicloId]).toEqual([null, null]);
  });

  describe('reabierto con la parcela ocupada', () => {
    const reabierto = () => {
      const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
      ciclo.registrarSiembra('2026-05-02');
      ciclo.cerrar('2026-10-31');
      ciclo.reabrir();
      return ciclo;
    };

    it('sin corte (formación) no guarda la fecha del cierre revertido', () => {
      const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
      ciclo.registrarSiembra('2026-05-02');
      ciclo.cerrar('2026-10-31');

      ciclo.reabrir({ conCorte: false });

      expect(ciclo.instantanea()).toMatchObject({ estado: 'en_curso', fechaDeCierreRevertido: null });
    });

    it('guarda la fecha del cierre revertido y la borra al cerrar de nuevo', () => {
      const ciclo = reabierto();

      expect(ciclo.instantanea()).toMatchObject({
        estado: 'en_curso',
        fechaDeCierre: null,
        fechaDeCierreRevertido: '2026-10-31',
      });
      ciclo.cerrar('2026-11-05');
      expect(ciclo.instantanea().fechaDeCierreRevertido).toBeNull();
    });

    it('rechaza un hecho posterior a la siembra de quien ocupa ahora la parcela y admite uno anterior', () => {
      const ciclo = reabierto().conOcupanteNuevoDesde('2026-11-15');

      expect(() => ciclo.exigirHechoAnteriorAlOcupanteNuevo('2026-11-20')).toThrow(HechoPosteriorAlOcupanteNuevo);
      expect(() => ciclo.exigirHechoAnteriorAlOcupanteNuevo('2026-11-15')).not.toThrow();
      expect(() => ciclo.exigirHechoAnteriorAlOcupanteNuevo('2026-11-10')).not.toThrow();
    });

    it('sin otro ocupante no rechaza nada', () => {
      expect(() => reabierto().exigirHechoAnteriorAlOcupanteNuevo('2027-01-01')).not.toThrow();
    });
  });

  it('copia la configuración de las cosechas una sola vez, en la primera cosecha', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    const primera = {
      coproductoAparte: 'rechazar',
      subproductoAparte: 'sin_valor',
      sinProduccionEsperada: 'bloquear',
    } as const;
    const segunda = {
      coproductoAparte: 'valor_neto',
      subproductoAparte: 'rechazar',
      sinProduccionEsperada: 'avisar',
    } as const;

    expect(ciclo.configuracionDeCosechas).toBeNull();
    expect(ciclo.fijarConfiguracionDeCosechas(primera)).toBe(true);
    expect(ciclo.fijarConfiguracionDeCosechas(segunda)).toBe(false);

    expect(ciclo.configuracionDeCosechas).toEqual(primera);
  });

  it('solo un ciclo cerrado se reconoce como cerrado', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    const cerrado = Ciclo.reconstruir({ ...ciclo.instantanea(), estado: 'cerrado', fechaDeCierre: '2026-11-01' });

    expect([ciclo.estaCerrado(), cerrado.estaCerrado(), cerrado.estaAbierto()]).toEqual([false, true, false]);
  });
  it('anota la fecha de corte del saldo inicial y pasa a en curso', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());

    ciclo.registrarSaldoInicial('2026-12-31');

    expect(ciclo.instantanea()).toMatchObject({ saldoInicialEn: '2026-12-31', estado: 'en_curso' });
  });

  it('acepta repetir la misma fecha de corte y rechaza otra', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    ciclo.registrarSaldoInicial('2026-12-31');

    expect(() => ciclo.registrarSaldoInicial('2026-12-31')).not.toThrow();
    expect(() => ciclo.registrarSaldoInicial('2026-12-30')).toThrow(CicloInvalido);
  });

  it('no registra saldo inicial en un ciclo cerrado', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    const cerrado = Ciclo.reconstruir({ ...ciclo.instantanea(), estado: 'cerrado', fechaDeCierre: '2026-11-01' });

    expect(() => cerrado.registrarSaldoInicial('2026-12-31')).toThrow(CicloNoAbierto);
  });

  it('corrige la fecha de corte del saldo inicial y exige que lo tenga', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    expect(() => ciclo.corregirSaldoInicial('2026-12-30')).toThrow(CicloInvalido);
    ciclo.registrarSaldoInicial('2026-12-31');

    ciclo.corregirSaldoInicial('2026-12-30');

    expect(ciclo.instantanea().saldoInicialEn).toBe('2026-12-30');
  });

  it('al quitar el saldo inicial vuelve a planificado, o sigue en curso si ya tenía siembra real', () => {
    const sinSiembra = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    sinSiembra.registrarSaldoInicial('2026-12-31');
    const sembrado = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    sembrado.registrarSiembra('2026-05-10');
    sembrado.registrarSaldoInicial('2026-12-31');

    sinSiembra.quitarSaldoInicial({ conRegistrosPropios: false });
    sembrado.quitarSaldoInicial({ conRegistrosPropios: false });

    expect(sinSiembra.instantanea()).toMatchObject({ saldoInicialEn: null, estado: 'planificado' });
    expect(sembrado.instantanea()).toMatchObject({ saldoInicialEn: null, estado: 'en_curso' });
    expect(() => sembrado.quitarSaldoInicial({ conRegistrosPropios: false })).toThrow(CicloInvalido);
  });

  it('sin siembra real pero con algún registro propio sigue en curso al quitar el saldo', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    ciclo.registrarSaldoInicial('2026-12-31');

    ciclo.quitarSaldoInicial({ conRegistrosPropios: true });

    expect(ciclo.instantanea()).toMatchObject({ saldoInicialEn: null, estado: 'en_curso' });
  });

  it('no quita el saldo inicial de un ciclo cerrado', () => {
    const ciclo = Ciclo.crear(empresaId, datosDeCicloDePrueba());
    ciclo.registrarSaldoInicial('2026-12-31');
    const cerrado = Ciclo.reconstruir({ ...ciclo.instantanea(), estado: 'cerrado', fechaDeCierre: '2026-12-01' });

    expect(() => cerrado.quitarSaldoInicial({ conRegistrosPropios: false })).toThrow(CicloNoAbierto);
  });
});
