import { BolsaFija } from '../../../pruebas/dobles-de-repartos.js';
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
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import { Ciclo } from '../../../dominio/ciclo.js';
import { AsignacionInvalida } from '../../../dominio/errores-de-asignaciones.js';
import { RentaExcedeLoPactado, RentaYaDevengada } from '../../../dominio/errores-de-renta-en-especie.js';
import {
  AsignacionesEnMemoria,
  ContadorFijo,
  FechasAbiertasFijas,
  OrigenesEnMemoria,
  PorAsignarFijo,
  ReferenciasDeAsignacionesEnMemoria,
} from '../../../pruebas/dobles-de-asignaciones.js';
import { AuxiliarEnMemoria, CiclosEnMemoria, FechaDeInicioFija } from '../../../pruebas/dobles-de-labores.js';
import { BolsaFija } from '../../../pruebas/dobles-de-repartos.js';
import type { SolicitudDeRentaEnEspecie, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import type { ContratosDeRenta } from '../../puertos/renta-en-especie.js';
import { AnularAsignacion } from './anular-asignacion.js';
import { RegistrarRentaEnEspecie } from './registrar-renta-en-especie.js';
import type { DependenciasDeRentaEnEspecie } from './preparar-renta-en-especie.js';

const operador = operadorDePrueba();
const RUBRO = '00000000-0000-4000-8000-0000000000b1';
const ARTICULO = '00000000-0000-4000-8000-0000000000a1';
const CONTRATO = '00000000-0000-4000-8000-0000000000c1';
const LOCALIDAD = '00000000-0000-4000-8000-0000000000f1';
const PARCELA = '00000000-0000-4000-8000-0000000000e1';
const TODO: VistaDeAsignaciones = { verCostos: true, libro: 'permitido', bancos: 'permitido', contratos: 'permitido' };

class ContratosFijos implements ContratosDeRenta {
  constructor(public contrato: ContratoDeRenta | null) {}

  async obtener(): Promise<ContratoDeRenta> {
    if (!this.contrato) throw new RecursoNoEncontrado('El contrato');
    return this.contrato;
  }

  async enEspecieDeParcelas(): Promise<ContratoDeRenta[]> {
    return this.contrato ? [this.contrato] : [];
  }
}

const contratoEnEspecie = (): ContratoDeRenta => ({
  contratoId: CONTRATO,
  numero: 1,
  localidadId: LOCALIDAD,
  lado: 'recibido',
  clase: 'arrendamiento',
  estado: 'vigente',
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'mensual',
  producto: 'maíz',
  unidadDeEspecie: 'quintal',
  cantidadPorPeriodo: '10',
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  fechaDeTerminacion: null,
  parcelaIds: [PARCELA],
});

function cicloNuevo(): Ciclo {
  return Ciclo.crear(Identificador.desde(operador.empresaId), {
    codigo: 'C-1',
    nombre: 'Maíz de primera',
    localidadId: LOCALIDAD,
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
        areaSembradaCentesimas: 10000,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
        factorDeOcupacion: '1',
      },
    ],
  });
}

let ciclo: Ciclo;
let asignaciones: AsignacionesEnMemoria;
let auxiliar: AuxiliarEnMemoria;
let auditoria: AuditoriaEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let contratos: ContratosFijos;
let dependencias: DependenciasDeRentaEnEspecie;

beforeEach(() => {
  ciclo = cicloNuevo();
  asignaciones = new AsignacionesEnMemoria();
  auxiliar = new AuxiliarEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  contratos = new ContratosFijos(contratoEnEspecie());
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-06-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    auxiliar,
    repositorio: asignaciones,
    consultas: asignaciones,
    origenes: new OrigenesEnMemoria([], asignaciones),
    porAsignar: new PorAsignarFijo(),
    contador: new ContadorFijo(),
    fechas: new FechasAbiertasFijas(),
    fechaDeInicio: new FechaDeInicioFija(),
    referencias: new ReferenciasDeAsignacionesEnMemoria([RUBRO], [LOCALIDAD], [ARTICULO]),
    contratos,
    bolsa: new BolsaFija(),
  };
});

const solicitud = (cambios: Partial<SolicitudDeRentaEnEspecie> = {}): SolicitudDeRentaEnEspecie => ({
  contratoId: CONTRATO,
  cicloId: ciclo.id.valor,
  localidadId: null,
  rubroId: RUBRO,
  mes: '2026-05-17',
  cantidad: '10',
  articuloId: ARTICULO,
  valorUnitario: '250.50',
  observaciones: null,
  ...cambios,
});

const registrar = (cambios: Partial<SolicitudDeRentaEnEspecie> = {}, vista = TODO) =>
  new RegistrarRentaEnEspecie(dependencias).ejecutar(operador, { solicitud: solicitud(cambios), vista });

describe('RegistrarRentaEnEspecie', () => {
  it('devenga el mes al valor de mercado: monto, auxiliar, evento y ciclo en curso', async () => {
    const renta = await registrar();

    expect(renta).toMatchObject({
      origen: 'renta_en_especie',
      monto: '2505.00',
      mes: '2026-05-01',
      fecha: '2026-05-01',
      cantidad: '10',
      valorUnitario: '250.50',
      contratoId: CONTRATO,
      articuloId: ARTICULO,
    });
    expect(auxiliar.filas).toEqual([
      expect.objectContaining({ origen: 'renta_en_especie', montoCentavos: 250_500, esReversa: false }),
    ]);
    expect(publicador.nombres()).toEqual(['cultivos.renta_en_especie_devengada']);
    expect(ciclo.instantanea().estado).toBe('en_curso');
  });

  it('a la bolsa común no toca el auxiliar de ningún ciclo', async () => {
    const renta = await registrar({ cicloId: null, localidadId: LOCALIDAD });

    expect(renta).toMatchObject({ cicloId: null, monto: '2505.00' });
    expect(auxiliar.filas).toEqual([]);
    expect(publicador.nombres()).toEqual(['cultivos.renta_en_especie_devengada']);
  });

  it('el mes ya devengado para ese contrato y destino no se repite, pero otro mes sí', async () => {
    await registrar();

    await expect(registrar({ mes: '2026-05-31' })).rejects.toBeInstanceOf(RentaYaDevengada);
    await expect(registrar({ mes: '2026-06-01' })).resolves.toMatchObject({ mes: '2026-06-01' });
  });

  it('exige costos.ver, rubro, artículo y contrato conocidos', async () => {
    await expect(registrar({}, { ...TODO, verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await expect(registrar({ rubroId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
    await expect(registrar({ articuloId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
    contratos.contrato = null;
    await expect(registrar()).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('exige poder ver los contratos de Parcelas', async () => {
    const sinPermiso = { ...TODO, contratos: 'sin_permiso' as const };
    const apagado = { ...TODO, contratos: 'modulo_apagado' as const };

    await expect(registrar({}, sinPermiso)).rejects.toThrow(/Parcelas/);
    await expect(registrar({}, apagado)).rejects.toThrow(/Parcelas/);
  });

  it('no devenga un mes que todavía no empieza', async () => {
    await expect(registrar({ mes: '2026-07-01' })).rejects.toBeInstanceOf(AsignacionInvalida);
  });

  it('el mismo contrato y mes no se reparte por encima de lo pactado entre ciclo y bolsa', async () => {
    await registrar({ cantidad: '6' });

    await expect(registrar({ cicloId: null, localidadId: LOCALIDAD, cantidad: '6' })).rejects.toBeInstanceOf(
      RentaExcedeLoPactado,
    );
    await expect(registrar({ cicloId: null, localidadId: LOCALIDAD, cantidad: '4' })).resolves.toMatchObject({
      cantidad: '4',
    });
  });

  it('con renta anual el tope es de todo el año, no de cada mes', async () => {
    contratos.contrato = { ...contratoEnEspecie(), periodicidad: 'anual' };
    await registrar({ cantidad: '10', mes: '2026-05-01' });

    await expect(registrar({ cantidad: '1', mes: '2026-06-01' })).rejects.toBeInstanceOf(RentaExcedeLoPactado);
  });

  it('rechaza cantidades o valores mal escritos y un monto menor que un centavo', async () => {
    await expect(registrar({ cantidad: '1,5' })).rejects.toBeInstanceOf(AsignacionInvalida);
    await expect(registrar({ valorUnitario: '0.000001' })).rejects.toBeInstanceOf(AsignacionInvalida);
  });

  it('un período contable cerrado mueve la fecha al primer día abierto y lo avisa', async () => {
    (dependencias.fechas as FechasAbiertasFijas).primerDia = '2026-05-10';

    const renta = await registrar();

    expect(renta.fecha).toBe('2026-05-10');
    expect(renta.avisos).toEqual([expect.objectContaining({ codigo: 'fecha_movida_a_periodo_abierto' })]);
  });
});

describe('AnularAsignacion de una renta en especie', () => {
  it('agrega la fila contraria del origen renta_en_especie, anuncia la anulación y audita', async () => {
    const renta = await registrar();

    const anulada = await new AnularAsignacion(dependencias).ejecutar(operador, {
      asignacionId: renta.id,
      motivo: 'Mes mal valuado',
      vista: TODO,
    });

    expect(anulada.estado).toBe('anulada');
    expect(auxiliar.filas.map((f) => [f.origen, f.montoCentavos, f.esReversa])).toEqual([
      ['renta_en_especie', 250_500, false],
      ['renta_en_especie', -250_500, true],
    ]);
    expect(publicador.nombres()).toEqual(['cultivos.renta_en_especie_devengada', 'cultivos.renta_en_especie_anulada']);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'cultivos.asignaciones', accion: 'anular' }),
    ]);
  });

  it('tras anular, el mes se puede devengar de nuevo', async () => {
    const renta = await registrar();
    await new AnularAsignacion(dependencias).ejecutar(operador, { asignacionId: renta.id, motivo: 'x', vista: TODO });

    await expect(registrar()).resolves.toMatchObject({ estado: 'vigente' });
  });
});
