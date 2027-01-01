/**
 * El escenario de CT-ORI-l sobre dobles en memoria: costos manuales de un activo del balance en los eventos de versión 3.
 * La contabilidad empieza el 2026-01-01 y «ajustes» es una cuenta de balance, así lo de resultados queda aparte.
 */
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { InicioContable } from '../dominio/inicio.js';
import { eventoRegistrado } from './escenario-de-hechos.soporte.js';
import { armarEscenarioDeLaPuente, operador } from './escenario-de-salidas-de-la-puente.soporte.js';

const RESULTADOS = { tipo: 'resultados', claseDeFlujo: 'operacion' } as const;

export async function armarEscenarioDeCostosManuales() {
  const e = await armarEscenarioDeLaPuente();
  const crear = async (codigo: string, datos: Record<string, unknown> = {}) =>
    (await e.crearDetalle({ codigo, nombre: `Cuenta ${codigo}`, ...datos })).id;
  await crear('3', { nombre: 'Otras de balance', esDeDetalle: false, rubro: null, claseDeFlujo: null });
  const c = {
    sueldos: await crear('2.5', { ...RESULTADOS, naturaleza: 'deudora', rubro: 'gastos_de_administracion' }),
    porAsignar: await crear('3.1', { rubro: 'otros_activos' }),
    deuda: await crear('3.2', { rubro: 'otras_cuentas_por_pagar' }),
    diferido: await crear('3.3', { rubro: 'ingresos_diferidos' }),
    conceptoDeBalance: await crear('3.4', { rubro: 'otros_activos' }),
    ajustes: await crear('3.5', { rubro: 'otros_activos' }),
    obras: await crear('3.6', { rubro: 'otros_activos' }),
  };
  e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', c.ajustes);
  e.enlaces.enlazar('construcciones_en_curso', c.obras);
  e.enlaces.enlazar('gasto_por_concepto', c.conceptoDeBalance, 'concepto-balance');
  const usar = (llave: string, cuentaId: string) => e.enlaces.enlazar('costos_manuales_de_activos', cuentaId, llave);
  usar('planilla_de_obra', c.sueldos);
  usar('otra', c.sueldos);
  usar('compra_sin_factura', c.deuda);
  const resultados = [e.cuentas.gasto, e.cuentas.recuperacion, c.sueldos];
  return {
    ...e,
    c,
    usar,
    /** Lo que la utilidad del ejercicio cambió: los ingresos menos los gastos. */
    utilidad: (ejercicio: number) => resultados.reduce((suma, id) => suma - e.saldo(id, ejercicio), 0),
    ajustes: () => e.saldo(c.ajustes),
    async iniciarEl(fecha: string): Promise<void> {
      const datos = { caso: 'desde_la_carga', mascara: '9.9.99.99', plantilla: null } as const;
      const firmas = { firmaRepresentante: null, firmaContador: null, registroDelContador: null };
      await e.inicios.guardar(
        InicioContable.crear(Identificador.desde(operador.empresaId), { fecha, ...datos, ...firmas }),
      );
    },
    cerrarEl(ejercicio: number, meses: readonly number[]): void {
      for (const mes of meses) e.periodos.poner(ejercicio, mes, 'cerrado');
    },
    /** La última partida automática: cuenta, Debe y Haber de cada línea. */
    ultima: () =>
      e
        .partidasAutomaticas()
        .at(-1)!
        .instantanea()
        .lineas.map(({ cuentaId, debe, haber }) => [cuentaId, debe, haber]),
  };
}

export type EscenarioDeCostosManuales = Awaited<ReturnType<typeof armarEscenarioDeCostosManuales>>;

export interface Costo {
  clave?: string;
  contrapartida?: string | null;
  fechaDelCosto?: string;
  monto?: number;
  concepto?: string;
}

/** Cómo va el evento: cuándo se registra, en qué activo y con qué versión. */
export interface Envio {
  fecha: string;
  activo?: string;
  enConstruccion?: boolean;
  esReclasificacion?: boolean;
  tipoDeRegistro?: 'activo' | 'bien_de_control';
  version?: number;
  /** El costo raíz, si este nació de pasarlo de obra. */
  raiz?: string;
  /** El activo o la mejora del registro raíz, al anular. */
  salida?: { evento: string; llave: 'activoId' | 'mejoraId'; valor: string };
}

const delActivo = ({ fecha, activo = 'activo-1', ...envio }: Envio) => ({
  empresaId: operador.empresaId,
  activoId: activo,
  claseId: 'clase-1',
  tipoDeRegistro: envio.tipoDeRegistro ?? 'activo',
  enConstruccion: envio.enConstruccion ?? false,
  esReclasificacion: envio.esReclasificacion ?? false,
  fecha,
});

const POR_OMISION = {
  clave: 'costo-1',
  contrapartida: 'planilla_de_obra' as string | null,
  fechaDelCosto: '2026-11-10',
  monto: 100_000,
  concepto: 'concepto-1',
};

const COMPRA = { documentoId: 'doc-1', lineaId: 'linea-1', enPuente: true };

function costoDe(costo: Costo, { version = 3, raiz }: Envio) {
  const { clave, contrapartida, fechaDelCosto, monto, concepto } = { ...POR_OMISION, ...costo };
  return {
    costoId: clave,
    ...(version >= 3 ? { fechaDelCosto } : {}),
    origen: contrapartida ? 'manual' : 'linea_de_compra',
    montoCentavos: monto,
    compra: contrapartida ? null : COMPRA,
    conceptoDeGastoId: concepto,
    contrapartida,
    clasificacionId: raiz ?? clave,
  };
}

export const registro = (envio: Envio, ...costos: Costo[]) =>
  eventoRegistrado(
    'activos-fijos.activo_capitalizado',
    { ...delActivo(envio), costos: (costos.length ? costos : [{}]).map((costo) => costoDe(costo, envio)) },
    envio.version ?? 3,
  );

export const mejora = (envio: Envio, ...costos: Costo[]) =>
  eventoRegistrado(
    'activos-fijos.mejora_capitalizada',
    {
      ...delActivo(envio),
      mejoraId: 'mejora-1',
      clase: 'mejora',
      montoCentavos: costos.reduce((suma, { monto = 100_000 }) => suma + monto, 0),
      excesoContableCentavos: 0,
      costos: costos.map((costo) => costoDe(costo, envio)),
    },
    envio.version ?? 3,
  );

export function anulacion(envio: Envio, costo: Costo = {}) {
  const porOmision = { evento: 'activos-fijos.activo_capitalizado', llave: 'activoId', valor: 'activo-1' };
  return eventoRegistrado(
    'activos-fijos.costo_anulado',
    { ...delActivo(envio), ...costoDe(costo, envio), salida: envio.salida ?? porOmision },
    envio.version ?? 3,
  );
}
