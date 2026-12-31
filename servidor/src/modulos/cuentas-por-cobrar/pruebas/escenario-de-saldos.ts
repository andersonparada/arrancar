import { CabidaEnMemoria } from './dobles-de-cabida.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  operadorDePrueba,
  PublicadorEventosEnMemoria,
  RelojFijo,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { RetencionPorDevolver } from '../aplicacion/puertos/puertos-de-anulacion.js';
import { guardiaDePrueba } from '../aplicacion/funciones/dobles-de-funciones.soporte.js';
import { LibroEnMemoria } from './dobles-de-aplicaciones.js';
import { ConsultasEnMemoria, DocumentosEnMemoria, MovimientosEnMemoria } from './dobles-de-cartera.js';
import { AutorizacionesEnMemoria, CobrosEnMemoria, RetencionesEnMemoria } from './dobles-de-cobros.js';
import {
  AjustesEnMemoria,
  BancoDeDevolucionesEnMemoria,
  CargaInicialEnMemoria,
  CrucesEnMemoria,
  DevolucionesEnMemoria,
  SaldosDeCobrosEnMemoria,
} from './dobles-de-saldos.js';

export const HOY_DE_SALDOS = '2026-03-20';

/** Los dobles del saldo a favor, los ajustes, las devoluciones y la anulación, armados juntos. */
export class EscenarioDeSaldos {
  readonly operador = operadorDePrueba();
  readonly cliente = crypto.randomUUID();
  readonly documentos = new DocumentosEnMemoria();
  readonly consultas = new ConsultasEnMemoria(this.documentos);
  readonly saldos = new SaldosDeCobrosEnMemoria();
  readonly cruces = new CrucesEnMemoria();
  readonly ajustes = new AjustesEnMemoria();
  readonly devoluciones = new DevolucionesEnMemoria();
  readonly movimientos = new MovimientosEnMemoria();
  readonly libro = new LibroEnMemoria();
  readonly banco = new BancoDeDevolucionesEnMemoria();
  readonly auditoria = new AuditoriaEnMemoria();
  readonly publicador = new PublicadorEventosEnMemoria();
  readonly autorizaciones = new AutorizacionesEnMemoria();
  readonly cargaInicial = new CargaInicialEnMemoria();
  bancosActivo = true;
  readonly abonosDeNotaPorCompletar = new Set<string>();
  readonly abonosPorRegularizar = new Set<string>();
  /** Los permisos directos de quien devuelve. */
  permisos: string[] = [];
  cajaEncendida = false;
  autorizacionDeOtraPersona = false;
  /** El usuario es dueño y la autorización que trae es la suya. */
  esDueno = false;
  /** Las retenciones que el cobro por anular descontó. */
  retencionesAplicadas: RetencionPorDevolver[] = [];
  readonly retenciones = new RetencionesEnMemoria();

  /** Lo que comparten todos los casos de uso. */
  comunes() {
    return {
      guardia: guardiaDePrueba(),
      cargaInicial: this.cargaInicial,
      documentos: this.documentos,
      consultas: this.consultas,
      saldos: this.saldos,
      cruces: this.cruces,
      ajustes: this.ajustes,
      movimientos: this.movimientos,
      libro: this.libro,
      lecturas: this.lecturasDeCobros(),
      correlativos: new CorrelativosEnMemoria(),
      publicadorEventos: this.publicador,
      auditoria: this.auditoria,
      reloj: new RelojFijo(HOY_DE_SALDOS),
      liberaciones: { ultima: async () => this.saldoLibreDesde },
      cabida: this.cabida,
      tope: { topeDeDiferenciaMenorCentavos: async () => 100 },
    };
  }

  /** El último día en que se quitó una aplicación o se anuló una devolución de los orígenes. */
  saldoLibreDesde: string | null = null;
  readonly cabida = new CabidaEnMemoria();
  /** Las aprobaciones de Bancos; apagadas por omisión. */
  readonly aprobaciones = {
    encendida: false,
    aprobadores: 0 as 0 | 1 | 2,
    control: async () => ({ encendida: this.aprobaciones.encendida, acumula: true }),
    evaluar: async () => ({ aprobadores: this.aprobaciones.aprobadores }),
  };

  private delEntornoDeDevolver() {
    return {
      saldosDeDevoluciones: {
        deNotaPorCompletar: async (abonoId: string) => this.abonosDeNotaPorCompletar.has(abonoId),
        marcadoDeAbonos: async (ids: readonly string[]) =>
          new Map(ids.filter((id) => this.abonosPorRegularizar.has(id)).map((id) => [id, Number.MAX_SAFE_INTEGER])),
      },
      permisosDeUsuario: { enCuenta: async () => ({ roles: [], directos: this.permisos }) } as never,
      entorno: {
        bancosActivo: async () => this.bancosActivo,
        cajaEncendida: async () => this.cajaEncendida,
      },
    };
  }

  deDevolver() {
    return {
      ...this.comunes(),
      ...this.delEntornoDeDevolver(),
      devoluciones: this.devoluciones,
      lecturas: this.devoluciones,
      numerador: { siguiente: async () => ({ numero: 1, anio: 2026 }) },
      movimientos: this.movimientos,
      banco: this.banco,
      autorizaciones: {
        consumirDeOtraPersona: async () => this.autorizacionDeOtraPersona,
        consumirPropia: async () => this.esDueno,
      },
      duenos: { elUsuarioPuedeActuarSolo: async () => this.esDueno },
      clientes: {
        nombreDelCliente: async (id: string) => (id === this.cliente ? 'Distribuidora Quiroa' : null),
        nombresDelCliente: async () => ['Distribuidora Quiroa'],
      },
      recibos: this.lecturasDeCobros(),
      aprobaciones: this.aprobaciones,
    };
  }

  deAnular() {
    return {
      ...this.comunes(),
      devoluciones: this.devoluciones,
      cuentasDeBancos: { cuentaDe: async () => null },
      anulaciones: {
        aplicacionesVigentes: async (cobroId: string) =>
          this.saldos.aplicaciones
            .filter((a) => a.vigente && a.cobroId === cobroId)
            .map((a) => ({ ...a, delSaldoAFavor: a.cruceId !== null })),
        retencionesVigentes: async () => this.retencionesAplicadas,
        anular: async (cobroId: string) => {
          const cobro = this.saldos.cobros.get(cobroId)!;
          this.saldos.cobros.set(cobroId, { ...cobro, estado: 'anulado' });
          this.saldos.aplicaciones = this.saldos.aplicaciones.map((a) =>
            a.cobroId === cobroId ? { ...a, vigente: false } : a,
          );
        },
      },
      retenciones: this.retenciones,
      banco: this.banco,
      autorizaciones: this.autorizaciones,
    };
  }

  /** Un recibo de este cliente con Q112.00 libres. */
  recibo(cambios: Parameters<SaldosDeCobrosEnMemoria['sembrar']>[0] = {}) {
    return this.saldos.sembrar({ clienteId: this.cliente, ...cambios });
  }

  factura(totalCentavos = 11200) {
    return this.documentos.sembrar({ clienteId: this.cliente, totalCentavos, fechaEmision: '2026-03-10' });
  }

  /** El detalle del cobro que devuelven los casos de uso: solo importa el id. */
  private lecturasDeCobros() {
    const cobros = new CobrosEnMemoria(this.documentos);
    return Object.assign(cobros, {
      buscar: async (id: string) => {
        const cobro = this.saldos.cobros.get(id)!;
        return {
          cobro: { ...cobro, numero: 1, anioDeNumero: 2026, anticipo: null } as never,
          clienteNombre: 'Distribuidora Quiroa',
          registradoPor: null,
          aplicadoCentavos: 0,
          retenidoCentavos: 0,
          devueltoCentavos: 0,
          saldoAFavorCentavos: cobro.libreCentavos,
        };
      },
    });
  }
}
