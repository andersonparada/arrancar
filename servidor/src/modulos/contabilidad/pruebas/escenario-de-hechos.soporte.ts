import { randomUUID } from 'node:crypto';
import type { EventoRegistrado } from '../../core/contratos/core.contratos.js';
import { CorrelativosEnMemoria, UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { cargarContextoDeReglas } from '../aplicacion/casos-uso/hechos/contexto-de-reglas.js';
import { ProcesadorDeEvento } from '../aplicacion/casos-uso/hechos/procesador-de-evento.js';
import { ProcesarEventos } from '../aplicacion/casos-uso/hechos/procesar-eventos.js';
import { ReprocesarHechos } from '../aplicacion/casos-uso/hechos/reprocesar-hechos.js';
import type { DependenciasDeHechos } from '../aplicacion/casos-uso/hechos/dependencias-de-hechos.js';
import { catalogoDeReglasDeContabilizacion } from '../dominio/hechos/reglas-de-contabilizacion.js';
import {
  CalendarioEnMemoria,
  EnlacesPorRolEnMemoria,
  EventosEnMemoria,
  HechosEnMemoria,
  LlavesDeEnlaceEnMemoria,
  OrigenesEnMemoria,
  ProveedoresEnMemoria,
} from './dobles-de-hechos.js';
import { CargaInicialFija } from './dobles-de-inicio.js';
import { CuentasDeLineasEnMemoria } from './dobles-de-partidas.js';
import { armarEscenarioDePartidas, operador } from './escenario-de-partidas.soporte.js';

export { operador };

/** Un evento ya guardado en el registro, como lo recibe Contabilidad. */
export function eventoRegistrado(nombre: string, datos: object, version = 1): EventoRegistrado {
  return { id: randomUUID(), nombre, version, datos, ocurridoEn: new Date('2026-05-04T12:00:00Z') };
}

/**
 * Los casos de uso de los hechos sobre dobles en memoria: las cuentas Bancos y Caja del escenario de partidas, más una
 * cuenta de proveedores, una de gasto, una de IVA y una de resultados, con el proveedor `prov-1`.
 */
export async function armarEscenarioDeHechos() {
  const base = await armarEscenarioDePartidas();
  const hechos = new HechosEnMemoria();
  // Sin fecha de inicio en la empresa: cada compra se fecha con su emisión; quien pruebe el inicio la pone.
  const carga = new CargaInicialFija({ fechaDeInicio: null, cerrada: true });
  const enlaces = new EnlacesPorRolEnMemoria();
  const llaves = new LlavesDeEnlaceEnMemoria();
  const eventos = new EventosEnMemoria(hechos);
  const proveedores = await base.crearDetalle({ codigo: '1.3', nombre: 'Proveedores' });
  await base.crearDetalle({ codigo: '2', nombre: 'Gastos', esDeDetalle: false, tipo: 'resultados', rubro: null });
  const deResultados = { tipo: 'resultados', claseDeFlujo: 'operacion', naturaleza: 'deudora' } as const;
  const gasto = await base.crearDetalle({
    codigo: '2.1',
    nombre: 'Gasto de medicinas',
    rubro: 'gastos_de_administracion',
    ...deResultados,
  });
  const iva = await base.crearDetalle({ codigo: '1.5', nombre: 'IVA crédito fiscal' });
  const reversa = await base.crearDetalle({
    codigo: '2.2',
    nombre: 'Ajustes de ejercicios anteriores',
    rubro: 'otros_gastos',
    ...deResultados,
  });
  const rectificar = await base.crearDetalle({ codigo: '1.7', nombre: 'IVA por rectificar' });
  enlaces.enlazar('proveedores', proveedores.id);
  enlaces.enlazar('gasto_por_concepto', gasto.id, 'concepto-1');
  enlaces.enlazar('iva_credito_fiscal', iva.id);
  const dependencias: DependenciasDeHechos = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: base.auditoria,
    correlativos: new CorrelativosEnMemoria(true),
    partidas: base.partidas,
    consultas: base.partidas,
    periodos: base.periodos,
    cuentas: new CuentasDeLineasEnMemoria(base.cuentas),
    inicios: base.inicios,
    hechos,
    enlaces,
    proveedores: new ProveedoresEnMemoria({ 'prov-1': { terceroId: 'tercero-1', categoriaId: null } }),
    origenes: new OrigenesEnMemoria(base.partidas),
    calendario: new CalendarioEnMemoria(base.periodos),
    politicas: {
      comisionesConFactura: async () => 'por_libro_de_compras',
      tipoDePersona: async () => 'individual',
      ajusteDeLoSalido: async () => 'segun_destino',
      ajusteDeLoProducido: async () => 'variacion',
    },
    catalogo: catalogoDeReglasDeContabilizacion(),
    pendientes: eventos,
    repartos: { deDocumentos: async () => [] },
    cargaInicial: carga,
    llaves,
  };
  return {
    ...base,
    hechos,
    carga,
    enlaces,
    llaves,
    dependencias,
    pendientes: eventos,
    cuentasDeHechos: { proveedores, gasto, iva, reversa, rectificar },
    /** Guarda el evento en el «registro» (para el reproceso) y lo manda a procesar como el aviso. */
    avisar: async (...registrados: EventoRegistrado[]) => {
      eventos.eventos.push(...registrados);
      const armada = (await base.inicios.obtener())?.armadaEn;
      const previos = registrados.filter(({ ocurridoEn }) => armada && ocurridoEn < armada);
      // Lo que ocurrió antes de armar se entregó, en la vida real, sin esta apertura a la vista: no cuenta como posterior.
      for (const evento of previos) await entregarSinLaApertura(dependencias, evento);
      const demas = registrados.filter((evento) => !previos.includes(evento));
      await new ProcesarEventos(dependencias).ejecutar(operador, demas);
    },
    /** Deja el evento en el registro sin avisarlo (como si el aviso no hubiera llegado): lo recoge el reproceso. */
    pendientesDelRegistro: (...registrados: EventoRegistrado[]) => eventos.eventos.push(...registrados),
    reprocesar: () => new ReprocesarHechos(dependencias).ejecutar(operador),
    partidasAutomaticas: () => base.partidas.todas().filter((p) => p.instantanea().tipo === 'automatica'),
  };
}

async function entregarSinLaApertura(dependencias: DependenciasDeHechos, evento: EventoRegistrado): Promise<void> {
  const carga = await dependencias.cargaInicial.obtener(operador);
  const cargado = await cargarContextoDeReglas(dependencias, operador, carga);
  if (!cargado) return;
  const opciones = { reproceso: true, contexto: cargado.contexto };
  await new ProcesadorDeEvento(dependencias).procesar(operador, evento, opciones);
}

/** Una factura de Q1,120.00 (con IVA) de `prov-1` por el concepto `concepto-1`. */
export function datosDeFactura(cambios: Record<string, unknown> = {}) {
  return {
    documentoId: 'doc-1',
    tipo: 'factura',
    proveedorId: 'prov-1',
    documentoAfectadoId: null,
    // Si la prueba solo mueve la fecha de efecto, la compra se emitió ese día.
    fechaEmision: cambios.fechaDeEfecto ?? '2026-03-10',
    totalCentavos: 112_000,
    retencionesCentavos: 0,
    tieneActivoFijo: false,
    empresaId: operador.empresaId,
    destino: 'cuentas-por-pagar',
    fechaDeEfecto: '2026-03-10',
    periodoDelLibro: '2026-03-01',
    regimenIva: 'general',
    regimenIsr: 'utilidades',
    serie: 'A',
    numero: '123',
    nitEmisor: '1234567',
    lineas: [
      {
        numero: 1,
        conceptoId: 'concepto-1',
        tipo: 'bien',
        esActivoFijo: false,
        esCombustible: false,
        baseCentavos: 100_000,
        ivaCentavos: 12_000,
        ivaNoAcreditableCentavos: 0,
        idpCentavos: 0,
        exentoCentavos: 0,
        otrosImpuestosCentavos: 0,
        totalCentavos: 112_000,
      },
    ],
    retenciones: [],
    documentoAfectado: null,
    ...cambios,
  };
}
