import { describe, expect, it } from 'vitest';
import { asuetoDe, comisionDe, SOLO_COMISION } from '../dominio/calculo/comisiones.soporte.js';
import { CATALOGO, entradaDeEjemplo } from '../dominio/calculo/entrada-de-ejemplo.soporte.js';
import type { HistoriaDeComisiones } from '../dominio/calculo/periodo-ganado.js';
import { AsuetoDeComisionDelFiniquito } from './asueto-de-comision-del-finiquito.js';
import {
  liquidarLaRelacion,
  type ContextoDeLiquidacion,
  type DatosDeLaRelacion,
} from './liquidacion-de-la-relacion.js';
import type { PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type { NovedadDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';
import type { RepositorioGruposDePago } from './puertos/repositorio-grupos-de-pago.js';

/** El ejemplo del dictamen: solo comisión, del 1 de julio de 2025 al 31 de diciembre de 2026, Q1,200.00 de diciembre. */
const FIN = '2026-12-31';
const GRUPO = '00000000-0000-4000-8000-000000000001';
const ASUETOS = [
  { ...asuetoDe('2026-12-24'), medioDia: true },
  asuetoDe('2026-12-25'),
  { ...asuetoDe(FIN), medioDia: true },
];
const RELACION = {
  trabajadorId: 't1',
  relacionId: 'r1',
  condicionId: 'c1',
  grupoDePagoId: 'g1',
  localidadId: 'l1',
  departamentoId: null,
  claseDeTrabajo: 'intelectual',
  destinoDelCosto: 'ventas',
  datosIncompletos: false,
  fechaDeInicio: '2025-07-01',
  antiguedadDesde: '2025-07-01',
  fechaDeFin: FIN,
  causaDeFin: 'renuncia',
  tipoDeContrato: 'indefinido',
  modalidadDelPlazo: null,
  fechaDeFinEstimada: null,
  posibleContratoIndefinido: false,
  relacionAnteriorSinFiniquito: false,
  ...SOLO_COMISION,
  condiciones: [{ vigenteDesde: '2025-07-01', ...SOLO_COMISION }],
  condicionesDeLaCadena: [],
  conceptoIsrEnLaCondicion: false,
  prestacionFijaEnLaCondicion: false,
  afiliadoIgss: false,
  esMadre: false,
} as unknown as RelacionPorLiquidar;

const COMISION = { ...comisionDe(FIN, '1200.00'), registradaPor: null } as NovedadDeFiniquito;

const MESES = Array.from({ length: 17 }, (_, i) => new Date(Date.UTC(2025, 6 + i, 1)).toISOString().slice(0, 7));
const PROPIOS: DatosDeLaRelacion = {
  historial: {
    recibos: MESES.map((mes) => ({
      desde: `${mes}-01`,
      hasta: `${mes}-28`,
      baseOrdinaria: 300_000,
      baseVacaciones: 300_000,
      comision: 300_000,
    })),
    pagos: [],
    goces: [],
    provisiones: [],
  },
  novedades: [COMISION],
};

const CONTEXTO: ContextoDeLiquidacion = {
  politica: {
    habilitado: true,
    prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
    baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
    periodoAnterior: 'ventana_o_historial',
    divisorAnual: 365,
    empresaAgricola: 'no',
  },
  cifras: {
    aguinaldoPct: '100.0000',
    bono14Pct: '100.0000',
    vacacionesDiasPorAnio: '15.0000',
    periodosAnterioresMaximos: '2.0000',
    mesesDelPromedioAgricola: 3,
    mesesDelPromedioGeneral: 12,
  },
  catalogo: CATALOGO,
  cuotas: {
    empresa: { estadoDeInscripcion: 'inscrita', aplicaIrtra: true, aplicaIntecap: true },
    parametros: { igssLaboralPct: '4.8300', igssPatronalPct: '10.6700', irtraPct: '1.0000', intecapPct: '1.0000' },
  },
};

const historiaCon = (cambios: Partial<HistoriaDeComisiones> = {}): HistoriaDeComisiones => ({
  novedades: [],
  asuetos: ASUETOS,
  condiciones: [],
  comisiones: [],
  asuetosPagados: new Map(),
  ...cambios,
});

async function conAsueto(historia: HistoriaDeComisiones): Promise<DatosDeLaRelacion> {
  const servicio = new AsuetoDeComisionDelFiniquito({
    historia: { de: async () => new Map([['t1', historia]]) },
    politicas: { paraCalcular: async () => ({ ...entradaDeEjemplo(), diasDeLaMismaSuspension: 0 }) },
    grupos: {
      buscar: async () => ({ instantanea: () => ({ fechaAncla: '2026-01-05' }) }),
    } as unknown as RepositorioGruposDePago,
  });
  const resultado = await servicio.agregar({} as never, { grupoDePagoId: GRUPO } as PlanillaParaLeer, {
    relaciones: [RELACION],
    propios: new Map([['r1', PROPIOS]]),
    catalogo: CATALOGO,
  });
  return resultado.get('r1')!;
}

const montos = (propios: DatosDeLaRelacion) => {
  const { lineas } = liquidarLaRelacion(RELACION, { contexto: CONTEXTO, propios }).recibo;
  const de = (naturaleza: string) =>
    lineas.filter((l) => l.naturaleza === naturaleza).reduce((suma, { monto }) => suma + monto, 0);
  return { aguinaldo: de('aguinaldo'), bono14: de('bono_14'), vacaciones: de('vacaciones_compensadas') };
};

describe('el asueto de la comisión en el finiquito (PL-COM-d)', () => {
  it('paga Q96.00 y su sexta parte, y los suma a las prestaciones', async () => {
    const propios = await conAsueto(historiaCon());

    const lineas = propios.asueto!.lineas.map(({ monto }) => monto);
    const antes = montos(PROPIOS);
    const despues = montos(propios);

    expect(lineas).toEqual([2_400, 4_800, 2_400, 1_600]);
    expect(despues.aguinaldo - antes.aguinaldo).toBe(933);
    expect(despues.bono14 - antes.bono14).toBe(933);
    expect(despues.vacaciones - antes.vacaciones).toBe(235);
  });

  it('los asuetos de comisiones anteriores solo se avisan, con sus fechas', async () => {
    const noviembre = { desde: '2026-11-01', hasta: '2026-11-30' };
    const historia = historiaCon({
      asuetos: [asuetoDe('2026-11-02'), ...ASUETOS],
      comisiones: [{ periodo: noviembre, monto: 100_000, sinAsueto: false, diasDeclarados: null }],
    });

    const { asueto } = await conAsueto(historia);

    expect(asueto!.avisos).toContainEqual({ codigo: 'comision_asueto_pendiente', detalle: '2026-11-02' });
    expect(asueto!.lineas.map(({ fechaDelAsueto }) => fechaDelAsueto)).not.toContain('2026-11-02');
  });
});
