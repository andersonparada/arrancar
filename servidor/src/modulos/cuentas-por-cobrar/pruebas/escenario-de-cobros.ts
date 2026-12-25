import { AjustesVigentesEnMemoria } from './dobles-de-conteos.js';
import { CabidaEnMemoria } from './dobles-de-cabida.js';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { RetencionDelClienteParaDestino } from '../../core/contratos/libro-de-ventas.contratos.js';
import { RegistrarCobro } from '../aplicacion/casos-uso/cobros/registrar-cobro.js';
import type { PeticionDeCobro } from '../aplicacion/apoyo/cobros/peticion-de-cobro.js';
import { AjustesEnMemoria, CargaInicialEnMemoria } from './dobles-de-saldos.js';
import { LibroEnMemoria } from './dobles-de-aplicaciones.js';
import { ConsultasEnMemoria, DocumentosEnMemoria } from './dobles-de-cartera.js';
import {
  AutorizacionesEnMemoria,
  BancoEnMemoria,
  CobrosEnMemoria,
  ConfiguracionEnMemoria,
  EntornoEnMemoria,
  NotasEnMemoria,
  NumeradorEnMemoria,
  DeudaEnMemoria,
  RetencionesEnMemoria,
} from './dobles-de-cobros.js';
import { guardiaDePrueba } from '../aplicacion/funciones/dobles-de-funciones.soporte.js';

export const HOY_DE_PRUEBA = '2026-03-20';

/** Todos los dobles de un cobro, armados juntos: cada prueba toma uno nuevo y cambia solo lo suyo. */
export class EscenarioDeCobros {
  readonly ajustesDeConteo = new AjustesVigentesEnMemoria();
  readonly cliente = crypto.randomUUID();
  readonly documentos = new DocumentosEnMemoria();
  readonly consultas = new ConsultasEnMemoria(this.documentos);
  readonly cobros = new CobrosEnMemoria(this.documentos);
  readonly libro = new LibroEnMemoria();
  readonly banco = new BancoEnMemoria();
  readonly notas = new NotasEnMemoria();
  readonly retenciones = new RetencionesEnMemoria();
  readonly entorno = new EntornoEnMemoria();
  readonly configuracion = new ConfiguracionEnMemoria();
  readonly autorizaciones = new AutorizacionesEnMemoria();
  readonly numerador = new NumeradorEnMemoria();
  readonly deudas = new DeudaEnMemoria();
  readonly auditoria = new AuditoriaEnMemoria();
  readonly publicador = new PublicadorEventosEnMemoria();
  readonly ajustes = new AjustesEnMemoria();
  readonly cargaInicial = new CargaInicialEnMemoria();
  readonly cabida = new CabidaEnMemoria();
  /** Lo que se cargó como saldo al inicio de cada saldo inicial (por id). */
  readonly saldosAlInicio = new Map<string, number>();

  constructor() {
    this.cobros.clientes.set(this.cliente, 'Distribuidora Quiroa');
  }

  /** El caso de uso armado con los dobles. */
  caso(): RegistrarCobro {
    return new RegistrarCobro({
      guardia: guardiaDePrueba(),
      publicadorEventos: this.publicador,
      auditoria: this.auditoria,
      reloj: new RelojFijo(HOY_DE_PRUEBA),
      documentos: this.documentos,
      consultas: this.consultas,
      cobros: this.cobros,
      lecturas: this.cobros,
      numerador: this.numerador,
      deudas: this.deudas,
      notas: this.notas,
      banco: this.banco,
      retenciones: this.retenciones,
      cargaInicial: this.cargaInicial,
      saldosIniciales: this.saldosIniciales(),
      libro: this.libro,
      entorno: this.entorno,
      configuracion: this.configuracion,
      ...{ autorizaciones: this.autorizaciones, cabida: this.cabida },
      ...{ ajustes: this.ajustes, ajustesDeConteo: this.ajustesDeConteo },
      tope: { topeDeDiferenciaMenorCentavos: async () => 100 },
    });
  }

  private saldosIniciales() {
    return {
      buscar: async (id: string) =>
        this.saldosAlInicio.has(id) ? ({ saldoAlInicioCentavos: this.saldosAlInicio.get(id)! } as never) : null,
    };
  }

  /** Una factura por cobrar de este cliente. */
  factura(total = 11200) {
    return this.documentos.sembrar({ clienteId: this.cliente, totalCentavos: total, fechaEmision: '2026-03-10' });
  }

  /** Un depósito por Q112.00 sin aplicar; cada prueba cambia lo suyo. */
  pedido(cambios: Partial<PeticionDeCobro> = {}): PeticionDeCobro {
    return {
      clienteId: this.cliente,
      forma: 'deposito',
      medio: 'transferencia',
      monto: '112.00',
      cuentaBancariaId: crypto.randomUUID(),
      aplicaciones: [],
      retenciones: [],
      retencionesNuevas: [],
      claseDelSaldoAFavor: 'cobro',
      puedeCobrarDirecto: true,
      ...cambios,
    };
  }

  /** Una retención vigente de un documento del libro, tal como la ve la cartera al cobrar. */
  retencion(documentoId: string | null, montoCentavos = 1200): RetencionDelClienteParaDestino {
    return {
      retencionId: crypto.randomUUID(),
      documentoId,
      referenciaDeSaldoInicial: null,
      regla: 'iva_otro_agente',
      impuesto: 'iva',
      montoCentavos,
      constanciaId: null,
      periodoDeAplicacion: '2026-03-01',
    };
  }
}
