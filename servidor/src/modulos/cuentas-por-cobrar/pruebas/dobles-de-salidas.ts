import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { guardiaDePrueba } from '../aplicacion/funciones/dobles-de-funciones.soporte.js';
import type { DependenciasDeSalidas } from '../aplicacion/apoyo/salidas-de-valores/dependencias-de-salidas.js';
import type {
  AnulacionDeSalidaDeValores,
  FilaDeSalida,
  HuellaDeSalida,
} from '../aplicacion/puertos/puertos-de-salidas.js';
import type { DocumentoPagadoConLoGuardado } from '../../core/contratos/planilla-dinero-guardado.contratos.js';
import type { SalidaDeValores } from '../dominio/salidas/salida-de-valores.js';

export const HOY_DE_LA_SALIDA = '2027-01-10';

type Guardada = SalidaDeValores & HuellaDeSalida & { anulacion: AnulacionDeSalidaDeValores | null };

export class SalidasEnMemoria {
  readonly salidas = new Map<string, Guardada>();

  async agregar(salida: SalidaDeValores & HuellaDeSalida) {
    this.salidas.set(salida.id, { ...salida, anulacion: null });
  }

  async bloquear(id: string) {
    return this.salidas.get(id) ?? null;
  }

  async marcarAnulada(id: string, anulacion: AnulacionDeSalidaDeValores) {
    Object.assign(this.salidas.get(id)!, { estado: 'anulado', anulacion });
  }

  async hayVigenteDePlanilla(documento: Parameters<SalidasEnMemoria['bloquearVigenteDePlanilla']>[0]) {
    return (await this.bloquearVigenteDePlanilla(documento)) !== null;
  }

  async bloquearVigenteDeCompra(pagoDeCompraId: string) {
    const suya = [...this.salidas.values()].find(
      (fila) => fila.pagoDeCompraId === pagoDeCompraId && fila.estado === 'vigente',
    );
    return suya ?? null;
  }

  async bloquearVigenteDeProveedor(pagoDeProveedorId: string) {
    const suya = [...this.salidas.values()].find(
      (fila) => fila.pagoDeProveedorId === pagoDeProveedorId && fila.estado === 'vigente',
    );
    return suya ?? null;
  }

  async bloquearVigenteDePlanilla({ pagoDePlanillaId, anticipoDePlanillaId }: DocumentoPagadoConLoGuardado) {
    const delDocumento = (s: Guardada) =>
      pagoDePlanillaId ? s.pagoDePlanillaId === pagoDePlanillaId : s.anticipoDePlanillaId === anticipoDePlanillaId;
    return [...this.salidas.values()].find((s) => s.estado === 'vigente' && delDocumento(s)) ?? null;
  }

  async anuladaDespuesDe(pagoIds: readonly string[], fecha: string) {
    const fechas = [...this.salidas.values()]
      .filter((s) => pagoIds.includes(s.pagoDePlanillaId ?? ''))
      .flatMap((s) => (s.anulacion && s.anulacion.fecha > fecha ? [s.anulacion.fecha] : []));
    return fechas.sort().at(-1) ?? null;
  }

  async ligarAlAnticipo(id: string, anticipo: { anticipoDePlanillaId: string; entregadoA: string }) {
    Object.assign(this.salidas.get(id)!, anticipo);
  }

  async porClave(clave: string) {
    return [...this.salidas.values()].find((s) => s.claveDeIdempotencia === clave) ?? null;
  }

  async conLaBoleta(cuenta: string, boleta: string) {
    const igual = (a: string | null, b: string) =>
      a?.replace(/[^a-z0-9]/gi, '').toUpperCase() === b.replace(/[^a-z0-9]/gi, '').toUpperCase();
    return (
      [...this.salidas.values()].find(
        (s) => s.estado === 'vigente' && igual(s.cuenta, cuenta) && igual(s.boleta, boleta),
      ) ?? null
    );
  }

  async buscar(id: string): Promise<FilaDeSalida | null> {
    const salida = this.salidas.get(id);
    if (!salida) return null;
    const anulacion = salida.anulacion && { fecha: salida.anulacion.fecha, motivo: salida.anulacion.motivo };
    return { salida, conceptoNombre: salida.conceptoId ? 'Servicios' : null, registradaPor: null, anulacion };
  }

  async listar() {
    const filas = await Promise.all([...this.salidas.keys()].map((id) => this.buscar(id)));
    return { filas: filas as FilaDeSalida[], total: filas.length };
  }
}

/** Todo lo de las salidas en memoria; el saldo, los cierres y los conteos son los que la prueba quiera. */
export class EscenarioDeSalidas {
  readonly salidas = new SalidasEnMemoria();
  readonly auditoria = new AuditoriaEnMemoria();
  readonly publicador = new PublicadorEventosEnMemoria();
  saldo = 100_000;
  abierta = true;
  ultimoConteo: string | null = null;
  conBancos = false;
  concepto: { nombre: string; admiteGastos: boolean } | null = { nombre: 'Servicios', admiteGastos: true };
  private correlativo = 0;

  dependencias(): DependenciasDeSalidas {
    return {
      guardia: guardiaDePrueba(),
      auditoria: this.auditoria,
      publicadorEventos: this.publicador,
      reloj: new RelojFijo(HOY_DE_LA_SALIDA),
      periodos: { estadoDe: async () => ({ abierta: this.abierta, primerDiaAbierto: null, definitiva: false }) },
      salidas: this.salidas,
      lecturas: this.salidas,
      numerador: { siguiente: async () => ({ numero: ++this.correlativo, anio: 2027 }) },
      dinero: { menorSaldo: async () => this.saldo },
      conteos: { fechaDelUltimo: async () => this.ultimoConteo },
      bancos: { estaActivo: async () => this.conBancos },
      conceptos: { buscar: async () => this.concepto, listar: async () => [] },
      semillaDeConceptos: { ejecutar: async () => undefined },
    };
  }
}
