import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Ciclo } from '../../../dominio/ciclo.js';
import {
  MontoSinPermiso,
  PerdidaDeCicloCerrado,
  PerdidaInvalida,
  PerdidaMayorQueElSaldo,
  PerdidaYaAnulada,
} from '../../../dominio/errores-de-perdidas.js';
import { CiclosCerradosEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
import { CostosParaCostearFijos } from '../../../pruebas/dobles-de-cosechas.js';
import { AuxiliarEnMemoria, CiclosEnMemoria, FechaDeInicioFija } from '../../../pruebas/dobles-de-labores.js';
import { PerdidasEnMemoria } from '../../../pruebas/dobles-de-perdidas.js';
import type { SolicitudDePerdida } from '../../dto/perdida.dto.js';
import { AnularPerdida } from './anular-perdida.js';
import type { DependenciasDePerdidas } from './dependencias-de-perdidas.js';
import { RegistrarPerdida } from './registrar-perdida.js';

const operador = operadorDePrueba();
const PARCELA = crypto.randomUUID();
const TODO = { verCostos: true };
const SIN_COSTOS = { verCostos: false };

function cicloNuevo(): Ciclo {
  return Ciclo.crear(Identificador.desde(operador.empresaId), {
    codigo: 'MZ-2026',
    nombre: 'Maíz de primera',
    localidadId: crypto.randomUUID(),
    clase: 'anual',
    cultivoId: crypto.randomUUID(),
    variedadId: null,
    destinoId: null,
    plantacionId: null,
    asociadoACicloId: null,
    divididoDeCicloId: null,
    fechaDeSiembraPlaneada: '2026-05-01',
    fechaDeCosechaEsperada: null,
    produccionEsperada: null,
    observaciones: null,
    parcelas: [
      {
        parcelaId: PARCELA,
        areaSembradaCentesimas: 698_737,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
        factorDeOcupacion: '1',
      },
    ],
  });
}

let ciclo: Ciclo;
let perdidas: PerdidasEnMemoria;
let auxiliar: AuxiliarEnMemoria;
let auditoria: AuditoriaEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let dependencias: DependenciasDePerdidas;

beforeEach(() => {
  ciclo = cicloNuevo();
  perdidas = new PerdidasEnMemoria();
  auxiliar = new AuxiliarEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  const costos = new CostosParaCostearFijos();
  costos.costos = { ...costos.costos, saldoCentavos: 100_000 };
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-10-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    repositorio: perdidas,
    consultas: perdidas,
    auxiliar,
    costos,
    fechaDeInicio: new FechaDeInicioFija(),
  };
});

const solicitud = (cambios: Partial<SolicitudDePerdida> = {}): SolicitudDePerdida => ({
  cicloId: ciclo.id.valor,
  fecha: '2026-09-15',
  causa: 'granizo',
  detalle: null,
  parcelas: [{ parcelaId: PARCELA, superficieM2: '3000' }],
  porcentaje: '25',
  monto: null,
  soporte: 'acta_notarial',
  referenciaDelSoporte: null,
  ...cambios,
});

const registrar = (cambios: Partial<SolicitudDePerdida> = {}, vista = TODO) =>
  new RegistrarPerdida(dependencias).ejecutar(operador, { solicitud: solicitud(cambios), vista });

describe('RegistrarPerdida', () => {
  it('toma el porcentaje del saldo, resta el monto del ciclo y lo anuncia', async () => {
    const perdida = await registrar();

    expect(perdida).toMatchObject({ monto: '250.00', porcentaje: '25.00', estado: 'vigente', avisos: [] });
    expect(auxiliar.filas).toEqual([
      expect.objectContaining({ origen: 'perdida', montoCentavos: -25_000, esReversa: false, rubroId: null }),
    ]);
    expect(publicador.nombres()).toEqual(['cultivos.perdida_registrada']);
    expect(publicador.publicados[0]!.datos).toMatchObject({ soporte: 'acta_notarial', conActa: true });
  });

  it('sin acta (informe técnico o ningún soporte), el evento lo dice para que Contabilidad use su llave', async () => {
    await registrar({ soporte: 'informe_tecnico' });

    expect(publicador.publicados[0]!.datos).toMatchObject({ conActa: false });
  });

  it('con monto escrito, lo usa tal cual', async () => {
    const perdida = await registrar({ porcentaje: null, monto: '400.50' });

    expect(perdida.monto).toBe('400.50');
    expect(auxiliar.filas[0]!.montoCentavos).toBe(-40_050);
  });

  it('sin acta o con solo informe técnico guarda y avisa', async () => {
    const perdida = await registrar({ soporte: 'ninguno' });

    expect(perdida.avisos.map((aviso) => aviso.codigo)).toEqual(['perdida_sin_acta']);
  });

  it('exige el porcentaje o el monto, no los dos ni ninguno', async () => {
    await expect(registrar({ porcentaje: null, monto: null })).rejects.toThrow(PerdidaInvalida);
    await expect(registrar({ monto: '10' })).rejects.toThrow(PerdidaInvalida);
  });

  it('escribir un monto pide poder ver los costos', async () => {
    await expect(registrar({ porcentaje: null, monto: '10' }, SIN_COSTOS)).rejects.toThrow(MontoSinPermiso);
  });

  it('con porcentaje, sin costos.ver, sale sin dinero', async () => {
    const perdida = await registrar({}, SIN_COSTOS);

    expect(perdida.monto).toBeNull();
    expect(perdida.porcentaje).toBe('25.00');
  });

  it('no pasa del saldo, y el saldo solo se informa a quien ve costos', async () => {
    const error = await registrar({ porcentaje: null, monto: '1000.01' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PerdidaMayorQueElSaldo);
    expect(JSON.stringify((error as PerdidaMayorQueElSaldo).detalles)).toContain('1000.00');
    await expect(registrar({ porcentaje: '100' }, SIN_COSTOS)).resolves.toBeDefined();
  });

  it('las parcelas son del ciclo y la superficie no pasa de lo sembrado', async () => {
    await expect(registrar({ parcelas: [{ parcelaId: crypto.randomUUID(), superficieM2: '1' }] })).rejects.toThrow(
      PerdidaInvalida,
    );
    await expect(registrar({ parcelas: [{ parcelaId: PARCELA, superficieM2: '9999999' }] })).rejects.toThrow(
      PerdidaInvalida,
    );
  });

  it('un ciclo inexistente o cerrado no admite pérdidas', async () => {
    await expect(registrar({ cicloId: crypto.randomUUID() })).rejects.toThrow(RecursoNoEncontrado);
    dependencias = { ...dependencias, ciclos: new CiclosCerradosEnMemoria(ciclo) };

    await expect(registrar()).rejects.toThrow(PerdidaDeCicloCerrado);
  });
});

describe('AnularPerdida', () => {
  const anular = (perdidaId: string, motivo = 'Se anotó dos veces') =>
    new AnularPerdida(dependencias).ejecutar(operador, { perdidaId, motivo, vista: TODO });

  it('agrega la fila contraria, anuncia y deja el rastro con el monto', async () => {
    const perdida = await registrar();

    const anulada = await anular(perdida.id);

    expect(anulada).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Se anotó dos veces' });
    expect(auxiliar.filas[1]).toMatchObject({ origen: 'perdida', montoCentavos: 25_000, esReversa: true });
    expect(publicador.nombres()).toEqual(['cultivos.perdida_registrada', 'cultivos.perdida_anulada']);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'cultivos.perdidas',
        accion: 'anular',
        anterior: expect.objectContaining({ monto: '250.00' }),
      }),
    ]);
  });

  it('no anula dos veces, ni una ajena, ni la de un ciclo cerrado', async () => {
    const perdida = await registrar();
    await anular(perdida.id);

    await expect(anular(perdida.id)).rejects.toThrow(PerdidaYaAnulada);
    await expect(anular(crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
    const otra = await registrar();
    dependencias = { ...dependencias, ciclos: new CiclosCerradosEnMemoria(ciclo) };
    await expect(anular(otra.id)).rejects.toThrow(PerdidaDeCicloCerrado);
  });
});
