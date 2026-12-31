import { DineroGuardadoEnMemoria } from './dobles-de-depositos.js';
import { randomUUID } from 'node:crypto';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AuditoriaEnMemoria, operadorDePrueba, RelojFijo } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { SolicitarAutorizacion } from '../aplicacion/casos-uso/autorizaciones/solicitar-autorizacion.js';
import type { SolicitudDeAutorizacion } from '../aplicacion/dto/autorizacion.dto.js';
import { Caja } from '../dominio/caja.js';
import {
  AutorizacionesDeCajaEnMemoria,
  AutorizantesEnMemoria,
  PermisosEnMemoria,
  VerificadorEnMemoria,
} from './dobles-de-autorizaciones.js';
import { AccesosACajasEnMemoria, CajasEnMemoria } from './dobles-de-cajas.js';
import { guardiaDePrueba } from '../aplicacion/funciones/dobles-de-funciones.soporte.js';

/** Estas pruebas no corrigen depósitos. */
const SIN_DEPOSITOS = {
  depositos: { bloquear: async () => null, bloquearRecibos: async () => [] },
  dinero: new DineroGuardadoEnMemoria(),
  cierres: { estaCerrada: async () => false },
};

export const operador = operadorDePrueba();
/** Quien pide la autorización. */
export const CAJERO = operador.usuarioId;
/** Quien la da. */
export const ENCARGADO = randomUUID();
export const HASH = 'a'.repeat(64);
export const ANULAR = 'cuentas-por-cobrar.ventas.anular';

/**
 * Un cajero y un encargado, los dos con el permiso de anular y con acceso a una caja con turno, y las piezas en
 * memoria para pedirle al caso de uso una autorización.
 */
export class EscenarioDeAutorizaciones {
  readonly cajas = new CajasEnMemoria();
  readonly accesos = new AccesosACajasEnMemoria();
  readonly verificador = new VerificadorEnMemoria();
  readonly permisos = new PermisosEnMemoria();
  readonly autorizaciones = new AutorizacionesDeCajaEnMemoria();
  readonly autorizantes = new AutorizantesEnMemoria();
  readonly auditoria = new AuditoriaEnMemoria();
  cajaId = '';
  private readonly solicitar = new SolicitarAutorizacion({
    guardia: guardiaDePrueba(),
    auditoria: this.auditoria,
    reloj: new RelojFijo('2026-03-20'),
    duenos: { elUsuarioPuedeActuarSolo: async () => false },
    verificador: this.verificador,
    cajas: this.cajas,
    accesos: this.accesos,
    autorizantes: this.autorizantes,
    autorizaciones: this.autorizaciones,
    permisosDeUsuario: this.permisos,
    ventas: { bloquearParaAnular: async () => null, pagosPorAnular: async () => [] },
    ventasPorRebajar: { leerVenta: async () => null },
    anulacionDirecta: { quienesVendieronOCobraron: async () => [] },
    ...SIN_DEPOSITOS,
    entorno: { bancosActivo: async () => false },
    vencidos: { calcular: () => Promise.reject(new Error('Sin lotes vencidos en este escenario')) } as never,
    devolucionesDeVenta: { preparar: async () => Promise.reject(new Error('sin devoluciones de venta')) },
    devoluciones: {
      preparar: async () => ({
        accion: 'devolver_saldo_directo' as const,
        hash: HASH,
        montoCentavos: 1000,
        exigencias: [['cuentas-por-cobrar.devoluciones.crear']],
        vetados: [],
        fueraDePlazo: false,
      }),
    },
  });

  static async armar(): Promise<EscenarioDeAutorizaciones> {
    const escenario = new EscenarioDeAutorizaciones();
    escenario.cajaId = await escenario.nuevaCaja();
    escenario.entrar('encargado', ENCARGADO);
    escenario.entrar('cajero', CAJERO);
    escenario.accesos.dar(escenario.cajaId, { usuarioId: CAJERO, usuario: 'cajero' });
    escenario.accesos.dar(escenario.cajaId, { usuarioId: ENCARGADO, usuario: 'encargado' });
    escenario.autorizantes.activos = [CAJERO, ENCARGADO];
    escenario.permisos.darPermisos(ENCARGADO, [ANULAR]);
    escenario.permisos.darPermisos(CAJERO, [ANULAR]);
    return escenario;
  }

  async nuevaCaja(directa = false): Promise<string> {
    const base = Caja.crear(Identificador.desde(operador.empresaId), {
      nombre: 'Caja',
      localidadId: null,
      bodegaId: null,
      activa: true,
    }).instantanea();
    const caja = Caja.reconstruir({ ...base, clase: directa ? 'directa' : 'con_turno' });
    await this.cajas.agregar(caja);
    return caja.id.valor;
  }

  /** Da de alta las credenciales de un usuario; la contraseña por omisión es `clave-del-<usuario>`. */
  entrar(usuario: string, id: string, contrasena = `clave-del-${usuario}`): void {
    this.verificador.cuentas.set(usuario, { contrasena, id });
  }

  /** Pide una autorización de `anular_venta` al encargado, sobre la caja del escenario. */
  pedir(cambios: Partial<SolicitudDeAutorizacion> = {}) {
    return this.solicitar.ejecutar(operador, {
      cajaId: this.cajaId,
      accion: 'anular_venta',
      usuario: 'encargado',
      contrasena: 'clave-del-encargado',
      monto: '125.50',
      hashDeOperacion: HASH,
      fondoInicial: null,
      ...cambios,
    });
  }
}
