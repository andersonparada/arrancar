import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import type { PoliticaDeRenta } from './politica-de-renta.js';
import type { CicloDeRenta, RentaDelContrato } from './vida-de-renta.js';

export const politica = (cambios: Partial<PoliticaDeRenta> = {}): PoliticaDeRenta => ({
  fechaContable: 'ultimo_dia',
  topePorCosecha: 'por_temporada',
  porcentaje: 'a_la_cosecha',
  fueraDeLaVidaDelCiclo: 'bloquear',
  articuloDistinto: 'avisar',
  diasParaDevengoAntiguo: 90,
  ajusteAlCerrar: 'automatico',
  baseDeLaCosecha: 'parcela_anotada',
  ...cambios,
});

/** Sin contratos que se le crucen, un contrato manda en sus parcelas desde su inicio, también después de vencido. */
const conSusParcelas = (datos: Omit<ContratoDeRenta, 'cubiertas'>): ContratoDeRenta => ({
  ...datos,
  cubiertas: datos.parcelaIds.map((parcelaId) => ({ parcelaId, desde: datos.fechaDeInicio, hasta: null })),
});

export const contrato = ({ cubiertas, ...cambios }: Partial<ContratoDeRenta> = {}): ContratoDeRenta => {
  const armado = conSusParcelas({
    contratoId: 'c1',
    numero: 1,
    localidadId: 'loc',
    lado: 'recibido',
    contraparteTerceroId: 'tercero-arrendador',
    clase: 'arrendamiento',
    estado: 'vigente',
    formaDeRenta: 'especie_cantidad',
    periodicidad: 'por_cosecha',
    producto: 'maíz',
    unidadDeEspecie: 'quintal',
    articuloId: null,
    unidadDeEspecieId: null,
    cantidadPorPeriodo: '100',
    porcentajeDeCosecha: null,
    fechaDeInicio: '2026-01-01',
    fechaDeFin: null,
    prorrogaAutomatica: false,
    fechaDeTerminacion: null,
    contraparte: 'Juan Pérez',
    parcelaIds: ['p1', 'p2'],
    divisiones: [],
    ...cambios,
  });
  return cubiertas ? { ...armado, cubiertas } : armado;
};

export const ciclo = (cambios: Partial<CicloDeRenta> = {}): CicloDeRenta => ({
  cicloId: 'ciclo-a',
  parcelas: ['p1'],
  desde: '2026-05-01',
  hasta: '2026-10-31',
  cierre: null,
  primerCosto: null,
  produccionEsperada: null,
  cosechado: null,
  ...cambios,
});

export const renta = (cambios: Partial<RentaDelContrato> = {}): RentaDelContrato => ({
  cicloId: 'ciclo-a',
  mes: '2026-06-01',
  cantidad: '40',
  articuloId: 'maiz',
  desde: '2026-05-01',
  hasta: '2026-10-31',
  parcelasDelCiclo: ['p1'],
  ...cambios,
});
