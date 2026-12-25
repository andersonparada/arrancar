import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DeclaracionDeIgss,
  PagoDeIsrRetenido,
  ResumenDelMes,
} from '../../../dominio/declaraciones/datos-de-declaracion.js';
import { totalDeCuotas } from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import type { AjusteDePersona } from '../../../dominio/declaraciones/datos-de-la-cuota-minima.js';
import type { DeclaracionPorGuardar, PresentacionPorGuardar } from '../../puertos/puertos-de-declaraciones.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import type { EstimadoDelMes } from './estimador-de-la-cuota-minima.js';

export const operador = { usuarioId: 'u1', cuentaId: 'c1', empresaId: 'e1', esSuperacceso: false } as Operador;
export const vista = { verMontos: true };

export const RESUMEN: ResumenDelMes = {
  trabajadores: 2,
  baseCentavos: 800000,
  laboralCentavos: 38640,
  patronalCentavos: 85360,
  irtraCentavos: 8000,
  intecapCentavos: 8000,
  altas: 1,
  bajas: 0,
  afiliadosSinNumero: 0,
  planillasSinAprobar: 0,
};

/** Lo que el doble recuerda para que las pruebas lo revisen. */
export interface Anotaciones {
  auditoria: Array<{ accion: string; recurso: string; motivo?: string | null }>;
  eventos: string[];
  bancos: string[];
  /** Lo que se ordenó pagar, en centavos. */
  montos: number[];
}

export interface OpcionesDelEntorno {
  resumen?: Partial<ResumenDelMes>;
  hoy?: string;
  isrCentavos?: number;
  /** Lo retenido si la empresa cuenta el ISR por la fecha de pago (por omisión, lo mismo que por devengo). */
  isrPorPagoCentavos?: number;
  mesDeRetencionDelIsr?: 'devengo' | 'pago';
  pagoDelIsrAntesDelCierre?: 'bloquear' | 'avisar';
  /** Recibos aprobados con ISR que todavía no tienen pago vigente. */
  recibosConIsrSinPagar?: number;
  bancosActivo?: boolean;
  veLaEmpresaEntera?: boolean;
  conAlcanceParcial?: 'ocultar' | 'permitir';
  /** El estimado de la cuota mínima (por omisión, completo y sin ajuste). */
  estimado?: Partial<EstimadoDelMes>;
}

/** Dependencias en memoria: repositorios con mapas, Bancos que anota lo que le ordenan y una transacción que solo corre. */
export function entornoDeDeclaraciones(opciones: OpcionesDelEntorno = {}) {
  const anotaciones: Anotaciones = { auditoria: [], eventos: [], bancos: [], montos: [] };
  const resumen = { ...RESUMEN, ...opciones.resumen };
  const guardadas = new Map<string, DeclaracionDeIgss>();
  const detalle = new Map<string, AjusteDePersona[]>();
  const estimado: EstimadoDelMes = {
    ...{ completo: true, parcial: false, personas: [], ajusteCentavos: 0, ajusteMaximoCentavos: 0 },
    ...opciones.estimado,
  };
  const pagosDeIsr = new Map<string, PagoDeIsrRetenido>();
  const cambiar = <T extends { id: string }>(mapa: Map<string, T>, id: string, cambios: Partial<T>) =>
    mapa.set(id, { ...mapa.get(id)!, ...cambios });
  const dependencias = {
    unidadDeTrabajo: { ejecutar: (_: Operador, trabajo: () => Promise<unknown>) => trabajo() },
    auditoria: {
      registrar: async (entrada: Anotaciones['auditoria'][number]) => void anotaciones.auditoria.push(entrada),
    },
    reloj: { hoy: async () => opciones.hoy ?? '2026-04-20' },
    periodos: { estadoDe: async () => ({ abierta: true }) },
    eventos: {
      publicar: async (lista: Array<{ nombre: string }>) =>
        void anotaciones.eventos.push(...lista.map((e) => e.nombre)),
    },
    operaciones: { buscar: async () => null, guardar: async () => undefined },
    declaraciones: {
      agregar: async (datos: DeclaracionPorGuardar) => {
        const id = `d${guardadas.size + 1}`;
        guardadas.set(id, {
          id,
          mes: datos.mes,
          estado: 'preparada',
          ...datos.resumen,
          totalCentavos: totalDeCuotas(datos.resumen),
          ajusteEstimadoCentavos: datos.ajusteEstimadoCentavos,
          ajusteMaximoCentavos: datos.ajusteMaximoCentavos,
          ajusteCentavos: 0,
          ajusteDeProduccionCentavos: 0,
          boletaCentavos: null,
          recargosCentavos: 0,
          recargosPagadosCentavos: null,
          motivoDelAjuste: null,
          numeroDePlanillaIgss: null,
          fechaDePresentacion: null,
          pagoMovimientoId: null,
          fechaDePago: null,
          observaciones: null,
          fechaDeAnulacion: null,
          motivoDeAnulacion: null,
        });
        return id;
      },
      bloquear: async (id: string) => guardadas.get(id) ?? null,
      buscar: async (id: string) => guardadas.get(id) ?? null,
      delMes: async (mes: string) =>
        [...guardadas.values()].find((d) => d.mes === mes && d.estado !== 'anulada') ?? null,
      presentar: async (id: string, { fecha, ...p }: PresentacionPorGuardar) =>
        void cambiar(guardadas, id, {
          ...{ estado: 'presentada', fechaDePresentacion: fecha, ...p },
          totalCentavos: totalDeCuotas(guardadas.get(id)!) + p.ajusteCentavos,
        }),
      pagar: async (id: string, p: { movimientoId: string; fecha: string; recargosCentavos: number }) =>
        void cambiar(guardadas, id, {
          ...{ estado: 'pagada', pagoMovimientoId: p.movimientoId, fechaDePago: p.fecha },
          recargosPagadosCentavos: p.recargosCentavos,
        }),
      anular: async (id: string, a: { fecha: string; motivo: string }) =>
        void cambiar(guardadas, id, { estado: 'anulada', fechaDeAnulacion: a.fecha, motivoDeAnulacion: a.motivo }),
      delMovimiento: async () => [],
    },
    ajustes: {
      agregar: async (id: string, personas: AjusteDePersona[]) => void detalle.set(id, [...personas]),
      deLaDeclaracion: async (id: string) => detalle.get(id) ?? [],
    },
    estimador: { estimar: async () => estimado },
    pagosDeIsr: {
      agregar: async (p: { id: string; mes: string; montoCentavos: number; fecha: string; movimientoId: string }) =>
        void pagosDeIsr.set(p.id, { ...p, estado: 'vigente', fechaDeAnulacion: null, motivoDeAnulacion: null }),
      bloquear: async (id: string) => pagosDeIsr.get(id) ?? null,
      buscar: async (id: string) => pagosDeIsr.get(id) ?? null,
      vigenteDelMes: async (mes: string) =>
        [...pagosDeIsr.values()].find((p) => p.mes === mes && p.estado === 'vigente') ?? null,
      anular: async (id: string, a: { fecha: string; motivo: string }) =>
        void cambiar(pagosDeIsr, id, { estado: 'anulado', fechaDeAnulacion: a.fecha, motivoDeAnulacion: a.motivo }),
      listar: async () => [...pagosDeIsr.values()],
      delMovimiento: async () => [],
    },
    consultas: {
      resumenDelMes: async () => resumen,
      isrRetenidoDelMes: async (_: string, por: string) =>
        (por === 'pago' ? opciones.isrPorPagoCentavos : undefined) ?? opciones.isrCentavos ?? 40000,
      recibosConIsrSinPagar: async () => opciones.recibosConIsrSinPagar ?? 0,
      listar: async () => [...guardadas.values()],
      veLaEmpresaEntera: async () => opciones.veLaEmpresaEntera ?? true,
    },
    bancos: {
      estaActivo: async () => opciones.bancosActivo ?? true,
      cuentaDelMovimiento: async () => 'cuenta-1',
      evaluarAprobacion: async () => ({ aplica: false, aprobadores: 0 }),
      registrarNota: async (
        _: Operador,
        orden: { conceptos: Array<{ claveDeSistema: string }>; montoCentavos: number },
      ) => {
        anotaciones.bancos.push(`nota:${orden.conceptos[0]?.claveDeSistema}`);
        anotaciones.montos.push(orden.montoCentavos);
        return { movimientoId: `m${anotaciones.bancos.length}`, avisos: [] };
      },
      anularMovimiento: async (_: Operador, a: { movimientoId: string }) => {
        anotaciones.bancos.push(`anular:${a.movimientoId}`);
        return { forma: 'inverso', fechaDelInverso: null };
      },
    },
    politicas: {
      diaDeAvisoDelIgss: async () => 15,
      diaDeAvisoDelIsr: async () => 5,
      mesDeRetencionDelIsr: async () => opciones.mesDeRetencionDelIsr ?? 'pago',
      pagoDelIsrAntesDelCierre: async () => opciones.pagoDelIsrAntesDelCierre ?? 'bloquear',
      conAlcanceParcial: async () => opciones.conAlcanceParcial ?? 'ocultar',
      toleranciaDeRedondeo: async () => 100,
    },
  };
  return { dependencias: dependencias as unknown as DependenciasDeDeclaraciones, anotaciones, resumen };
}
