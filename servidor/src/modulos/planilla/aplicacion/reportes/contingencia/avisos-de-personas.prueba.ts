import { describe, expect, it } from 'vitest';
import type { CondicionParaAvisosDeContrato } from '../../../dominio/avisos-de-contrato.js';
import type { ContextoDeHallazgos, PersonaDeContingencia, RelacionDeContingencia } from './hechos-de-contingencia.js';
import { hallazgosDeLasPersonas } from './avisos-de-personas.js';
import { TEXTOS_DE_CONTINGENCIA } from './textos-de-contingencia.js';

const RELACION: RelacionDeContingencia = {
  id: 'r1',
  fechaDeInicio: '2026-01-05',
  antiguedadDesde: '2026-01-05',
  fechaDeFin: null,
  causaDeFin: null,
  tipoDeContrato: 'indefinido',
  modalidadDelPlazo: null,
  fechaDeFinEstimada: null,
  contratoEscrito: true,
  fechaDeCelebracion: '2026-01-05',
  fechaDeEnvioADgt: '2026-01-06',
  constanciaVerbalEntregadaEn: null,
  naturalezaDelPuesto: 'permanente',
  conNovedadesTrasElPlazo: false,
  tipoDePago: 'sueldo',
  ultimaNovedad: null,
  finiquito: 'sin_finiquito',
};

const CONDICION: CondicionParaAvisosDeContrato = {
  fechaDeEnvioADgt: null,
  vigenteDesde: '2026-01-05',
  relacionId: 'r1',
  puestoId: 'p1',
  salarioBase: '3000.00',
  jornada: 'diurna',
  actividad: 'no_agricola',
  claseDeTrabajo: 'manual',
};

const persona = (
  relacion: Partial<RelacionDeContingencia> = {},
  extra: Partial<PersonaDeContingencia> = {},
): PersonaDeContingencia => ({
  id: 't1',
  nombre: 'Ana López',
  esMadre: false,
  datosIncompletos: false,
  afiliadoIgss: true,
  numeroDeAfiliacion: '123',
  relaciones: [{ ...RELACION, ...relacion }],
  condiciones: [CONDICION],
  ...extra,
});

const contexto = (cambios: Partial<ContextoDeHallazgos['politica']> = {}): ContextoDeHallazgos => ({
  desde: '2026-01-01',
  corte: '2026-12-15',
  diasMaxContratoVerbal: 60,
  politica: {
    diasParaPagarElFiniquito: 0,
    diasSinActividad: 30,
    diasSinDpiPorAnio: 30,
    diasParaAvisoDeRetiro: 3,
    finiquitoHabilitado: true,
    cuotasOmitidas: 'revelar',
    naturalezas: {},
    ...cambios,
  },
});

const codigos = (personas: PersonaDeContingencia[], cambios = {}) =>
  hallazgosDeLasPersonas(personas, contexto(cambios)).flatMap(({ avisos }) => avisos);

describe('avisos de la contingencia por persona', () => {
  it('el jornalero agrícola con contrato verbal no sale, y el oficinista con contrato verbal de más de 60 días sí', () => {
    const verbal = { contratoEscrito: false, fechaDeCelebracion: null, fechaDeEnvioADgt: null };
    const jornalero = persona(verbal, { condiciones: [{ ...CONDICION, actividad: 'agricola' }] });
    const oficinista = persona(verbal);

    expect(codigos([jornalero])).not.toContain('contrato_verbal_no_permitido');
    expect(codigos([oficinista])).toContain('contrato_verbal_no_permitido');
  });

  it('un contrato verbal reciente, dentro de los días de la ley, no sale', () => {
    const reciente = persona({ contratoEscrito: false, fechaDeInicio: '2026-12-01', antiguedadDesde: '2026-12-01' });

    expect(codigos([reciente])).not.toContain('contrato_verbal_no_permitido');
  });

  it('el contrato a plazo de una labor permanente y la antigüedad por revisar salen del dominio de la ficha', () => {
    const plazo = persona({
      tipoDeContrato: 'plazo_fijo',
      modalidadDelPlazo: 'fecha',
      fechaDeFinEstimada: '2026-12-31',
    });
    const conAnterior = persona(
      {},
      { relaciones: [RELACION, { ...RELACION, id: 'r0', fechaDeInicio: '2025-01-01', fechaDeFin: '2025-06-01' }] },
    );

    expect(codigos([plazo])).toContain('posible_contrato_indefinido');
    expect(codigos([conAnterior])).toContain('antiguedad_por_revisar');
  });

  it('la relación vencida y la relación abierta sin actividad avisan', () => {
    const vencida = persona({ tipoDeContrato: 'obra_determinada', fechaDeFinEstimada: '2026-11-01' });
    const sinActividad = persona({ tipoDePago: 'jornal', ultimaNovedad: '2026-09-01' });

    expect(codigos([vencida])).toContain('relacion_vencida');
    expect(codigos([sinActividad])).toContain('relacion_sin_actividad');
  });

  it('el despido injustificado de un contrato a plazo, antes del plazo, lleva los dos códigos en una fila', () => {
    const despedida = persona({
      tipoDeContrato: 'plazo_fijo',
      modalidadDelPlazo: 'fecha',
      fechaDeFinEstimada: '2027-03-01',
      fechaDeFin: '2026-06-30',
      causaDeFin: 'despido_injustificado',
      finiquito: 'liquidado',
    });
    const [hallazgo] = hallazgosDeLasPersonas([despedida], contexto());

    expect(hallazgo?.avisos).toEqual(
      expect.arrayContaining(['indemnizacion_fuera_del_sistema', 'terminacion_antes_del_plazo']),
    );
  });

  it('el despido indirecto con plazo fijo avisa con un texto que dice «puede» y no afirma el derecho', () => {
    const indirecto = persona({
      tipoDeContrato: 'plazo_fijo',
      modalidadDelPlazo: 'fecha',
      fechaDeFinEstimada: '2027-03-01',
      fechaDeFin: '2026-06-30',
      causaDeFin: 'despido_indirecto',
      finiquito: 'liquidado',
    });
    const texto = TEXTOS_DE_CONTINGENCIA.indemnizacion_fuera_del_sistema;

    expect(codigos([indirecto])).toContain('indemnizacion_fuera_del_sistema');
    expect(texto).toBe(
      'Puede existir una obligación por la terminación (indemnización o daños y perjuicios) que este sistema no calcula.',
    );
    expect(texto).not.toContain('da derecho');
  });

  it('el fin de plazo con posible contrato indefinido lleva indemnización; uno normal no', () => {
    const base = {
      tipoDeContrato: 'plazo_fijo' as const,
      fechaDeFin: '2026-06-30',
      causaDeFin: 'fin_de_plazo_u_obra' as const,
    };
    const permanente = persona({ ...base, naturalezaDelPuesto: 'permanente', finiquito: 'liquidado' });
    const temporal = persona({ ...base, naturalezaDelPuesto: 'temporal', finiquito: 'liquidado' });

    expect(codigos([permanente])).toContain('indemnizacion_fuera_del_sistema');
    expect(codigos([temporal])).toEqual([]);
  });

  it('el fallecimiento y la madre en la terminación avisan', () => {
    const fin = { fechaDeFin: '2026-07-01', finiquito: 'liquidado' as const };
    const fallecida = persona({ ...fin, causaDeFin: 'fallecimiento' });
    const madre = persona({ ...fin, causaDeFin: 'renuncia' }, { esMadre: true });

    expect(codigos([fallecida])).toContain('prestacion_post_mortem_fuera_del_sistema');
    expect(codigos([madre])).toContain('terminacion_con_posible_inamovilidad');
  });

  it('las terminaciones solo cuentan las del período, pero el finiquito pendiente cuenta todas', () => {
    const delAnioPasado = persona({ fechaDeFin: '2025-03-10', causaDeFin: 'renuncia' });
    const hallazgos = hallazgosDeLasPersonas([delAnioPasado], contexto());

    expect(hallazgos.map(({ avisos }) => avisos)).toEqual([['relacion_terminada_sin_finiquito']]);
    expect(hallazgos[0]?.detalle).toMatch(/Terminó hace 21 meses/);
  });

  it('el finiquito aprobado sin pagar sigue saliendo, y uno liquidado no', () => {
    const base = { fechaDeFin: '2026-07-01', causaDeFin: 'renuncia' as const };

    expect(codigos([persona({ ...base, finiquito: 'aprobado_sin_pagar' })])).toEqual(['finiquito_sin_pagar']);
    expect(codigos([persona({ ...base, finiquito: 'liquidado' })])).toEqual([]);
  });

  it('respeta los días para pagar el finiquito', () => {
    const reciente = persona({ fechaDeFin: '2026-12-12', causaDeFin: 'renuncia' });

    expect(codigos([reciente], { diasParaPagarElFiniquito: 5 })).toEqual([]);
    expect(codigos([reciente], { diasParaPagarElFiniquito: 0 })).toEqual(['relacion_terminada_sin_finiquito']);
  });

  it('con la liquidación fuera de Arrancar, la relación sale con el texto de §23.4.6; pasados 24 meses avisa la prescripción', () => {
    const vieja = persona({ fechaDeFin: '2024-06-30', causaDeFin: 'renuncia' });
    const [hallazgo] = hallazgosDeLasPersonas(
      [vieja],
      contexto({ finiquitoHabilitado: false, diasParaPagarElFiniquito: 3 }),
    );

    expect(hallazgo?.detalle).toContain('La liquidación se hace fuera de Arrancar; guarde la constancia firmada.');
    expect(hallazgo?.detalle).toContain('Posible prescripción (CT arts. 260 y 264)');
    expect(hallazgo?.detalle).toContain('salarios caídos');
  });
});
